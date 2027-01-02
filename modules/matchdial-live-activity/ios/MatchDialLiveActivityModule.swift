import ActivityKit
import ExpoModulesCore
import Foundation
import Security

private struct ActivityInput: Decodable {
    let id: String
    let home: String
    let away: String
    let homeShort: String
    let awayShort: String
    let kickoffMs: Double
    let updatedAtMs: Double
    let status: String
    let score: String?
    let staleLabel: String
    let kickoffLabel: String
    let remote: Bool?
    let statusLabel: String?
    let clock: String?

    var kickoff: Date { Date(timeIntervalSince1970: kickoffMs / 1000) }
    var attributes: MatchDialActivityAttributes {
        .init(matchId: id, home: home, away: away, homeShort: homeShort, awayShort: awayShort)
    }
    var content: ActivityContent<MatchDialActivityAttributes.ContentState> {
        let freshUntil = Date(timeIntervalSince1970: updatedAtMs / 1000).addingTimeInterval(20 * 60)
        let state = MatchDialActivityAttributes.ContentState(
            kickoff: kickoff, score: (status == "finished" || (status == "live" && freshUntil > Date())) ? score : nil,
            status: status, staleLabel: staleLabel, kickoffLabel: kickoffLabel,
            statusLabel: statusLabel, clock: status == "live" && freshUntil > Date() ? clock : nil)
        return ActivityContent(state: state, staleDate: status == "finished" ? nil : (status == "scheduled" ? kickoff : freshUntil))
    }
}

private enum PushCredential {
    static let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.kaplanmustafa.matchdial.push",
        kSecAttrAccount as String: "installation"
    ]
    static func read() throws -> String? {
        var lookup = query
        lookup[kSecReturnData as String] = true
        lookup[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(lookup as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = result as? Data,
              let value = String(data: data, encoding: .utf8) else {
            throw NSError(domain: "MatchDialPushCredential", code: Int(status))
        }
        return value
    }
    static func getOrCreate() throws -> String {
        if let existing = try read() { return existing }
        var bytes = [UInt8](repeating: 0, count: 32)
        let status = bytes.withUnsafeMutableBytes { buffer in
            SecRandomCopyBytes(kSecRandomDefault, buffer.count, buffer.baseAddress!)
        }
        guard status == errSecSuccess else { throw NSError(domain: "MatchDialPushCredential", code: Int(status)) }
        let secret = bytes.map { String(format: "%02x", $0) }.joined()
        var add = query
        add[kSecValueData as String] = Data(secret.utf8)
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let stored = SecItemAdd(add as CFDictionary, nil)
        if stored == errSecDuplicateItem, let existing = try read() { return existing }
        guard stored == errSecSuccess else { throw NSError(domain: "MatchDialPushCredential", code: Int(stored)) }
        return secret
    }
    static func clear() throws {
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw NSError(domain: "MatchDialPushCredential", code: Int(status))
        }
    }
}

private typealias MatchActivity = Activity<MatchDialActivityAttributes>

private actor LiveDelivery {
    static let shared = LiveDelivery()
    private var observers: [String: Task<Void, Never>] = [:]
    private var accepted: Set<String> = []
    private var stopped: Set<String> = []

    private func send(_ method: String, activity: MatchActivity, token: Data? = nil) async -> Bool {
        do {
            guard let secret = try PushCredential.read(),
                  let url = URL(string: "https://matchdial-push-kaplan.onrender.com/v1/live-activity") else { return false }
            var request = URLRequest(url: url, timeoutInterval: 90)
            request.httpMethod = method
            request.setValue("Bearer " + secret, forHTTPHeaderField: "Authorization")
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            var body = ["activityId": activity.id, "matchId": activity.attributes.matchId]
            if let token = token { body["token"] = token.map { String(format: "%02x", $0) }.joined() }
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
            let (_, response) = try await URLSession.shared.data(for: request)
            return (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
        } catch { return false }
    }
    private func register(_ activity: MatchActivity, token: Data) async {
        guard !Task.isCancelled else { return }
        if await send("PUT", activity: activity, token: token) {
            if Task.isCancelled { _ = await send("DELETE", activity: activity) }
            else { accepted.insert(activity.id) }
        } else { accepted.remove(activity.id) }
    }
    func observe(_ activity: MatchActivity) {
        guard observers[activity.id] == nil else { return }
        stopped.remove(activity.id)
        observers[activity.id] = Task {
            if let token = activity.pushToken {
                await register(activity, token: token)
                if !accepted.contains(activity.id) && !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: 10_000_000_000)
                    await register(activity, token: token)
                }
            }
            for await token in activity.pushTokenUpdates {
                guard !Task.isCancelled else { break }
                await register(activity, token: token)
            }
        }
    }
    func status(_ id: String) -> String {
        if accepted.contains(id) { return "remote" }
        return observers[id] == nil ? "local" : "pending"
    }
    func stop(_ activity: MatchActivity) {
        let observer = observers.removeValue(forKey: activity.id)
        guard !stopped.contains(activity.id), observer != nil || accepted.contains(activity.id) || activity.pushToken != nil else { return }
        stopped.insert(activity.id)
        observer?.cancel()
        accepted.remove(activity.id)
        Task { _ = await send("DELETE", activity: activity) }
    }
}

public class MatchDialLiveActivityModule: Module {
    public func definition() -> ModuleDefinition {
        Name("MatchDialLiveActivity")
        AsyncFunction("readPushSecret") { () throws -> String? in try PushCredential.read() }
        AsyncFunction("getOrCreatePushSecret") { () throws -> String in try PushCredential.getOrCreate() }
        AsyncFunction("clearPushSecret") { () throws -> Void in try PushCredential.clear() }
        Function("isEnabled") { ActivityAuthorizationInfo().areActivitiesEnabled }
        Function("activeMatchId") { MatchActivity.activities.first?.attributes.matchId }
        AsyncFunction("remoteStatus") { () async -> String in
            guard let activity = MatchActivity.activities.first else { return "local" }
            return await LiveDelivery.shared.status(activity.id)
        }
        AsyncFunction("start") { (json: String) async throws -> String in
            let input = try JSONDecoder().decode(ActivityInput.self, from: Data(json.utf8))
            let remaining = input.kickoff.timeIntervalSinceNow
            guard ActivityAuthorizationInfo().areActivitiesEnabled,
                  remaining <= 4 * 3600, remaining >= -4 * 3600,
                  input.status == "scheduled" || input.status == "live" else {
                throw NSError(domain: "MatchDialLiveActivity", code: 1)
            }
            for activity in MatchActivity.activities {
                if activity.attributes.matchId == input.id {
                    return activity.id
                }
                await LiveDelivery.shared.stop(activity)
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            if input.remote == true,
               let activity = try? MatchActivity.request(attributes: input.attributes, content: input.content, pushType: .token) {
                await LiveDelivery.shared.observe(activity)
                return activity.id
            }
            return try MatchActivity.request(attributes: input.attributes, content: input.content, pushType: nil).id
        }
        AsyncFunction("update") { (json: String) async throws -> Void in
            let input = try JSONDecoder().decode(ActivityInput.self, from: Data(json.utf8))
            for activity in MatchActivity.activities where activity.attributes.matchId == input.id {
                if input.status == "finished" {
                    await LiveDelivery.shared.stop(activity)
                    await activity.end(input.content, dismissalPolicy: .after(Date().addingTimeInterval(900)))
                } else if input.kickoff.timeIntervalSinceNow < -4 * 3600 {
                    await LiveDelivery.shared.stop(activity)
                    await activity.end(nil, dismissalPolicy: .immediate)
                } else {
                    if input.remote == true, activity.pushToken != nil { await LiveDelivery.shared.observe(activity) }
                    if input.remote == false { await LiveDelivery.shared.stop(activity) }
                    let existing = activity.content
                    if existing.state.status == "finished" || (existing.state.status == "live" && input.status != "live") { continue }
                    if existing.state.status == "live", let old = existing.staleDate, let new = input.content.staleDate, old >= new { continue }
                    await activity.update(input.content)
                }
            }
        }
        AsyncFunction("stop") { (id: String) async -> Void in
            for activity in MatchActivity.activities where activity.attributes.matchId == id {
                await LiveDelivery.shared.stop(activity)
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
    }
}
