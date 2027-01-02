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

    var kickoff: Date { Date(timeIntervalSince1970: kickoffMs / 1000) }
    var attributes: MatchDialActivityAttributes {
        .init(matchId: id, home: home, away: away, homeShort: homeShort, awayShort: awayShort)
    }
    var content: ActivityContent<MatchDialActivityAttributes.ContentState> {
        let freshUntil = Date(timeIntervalSince1970: updatedAtMs / 1000).addingTimeInterval(20 * 60)
        let state = MatchDialActivityAttributes.ContentState(
            kickoff: kickoff, score: status == "live" && freshUntil > Date() ? score : nil,
            status: status, staleLabel: staleLabel, kickoffLabel: kickoffLabel)
        return ActivityContent(state: state, staleDate: status == "scheduled" ? kickoff : freshUntil)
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

public class MatchDialLiveActivityModule: Module {
    public func definition() -> ModuleDefinition {
        Name("MatchDialLiveActivity")
        AsyncFunction("readPushSecret") { () throws -> String? in try PushCredential.read() }
        AsyncFunction("getOrCreatePushSecret") { () throws -> String in try PushCredential.getOrCreate() }
        AsyncFunction("clearPushSecret") { () throws -> Void in try PushCredential.clear() }
        Function("isEnabled") { ActivityAuthorizationInfo().areActivitiesEnabled }
        Function("activeMatchId") {
            Activity<MatchDialActivityAttributes>.activities.first?.attributes.matchId
        }
        AsyncFunction("start") { (json: String) async throws -> String in
            let input = try JSONDecoder().decode(ActivityInput.self, from: Data(json.utf8))
            let remaining = input.kickoff.timeIntervalSinceNow
            guard ActivityAuthorizationInfo().areActivitiesEnabled,
                  remaining <= 4 * 3600, remaining >= -4 * 3600,
                  input.status == "scheduled" || input.status == "live" else {
                throw NSError(domain: "MatchDialLiveActivity", code: 1)
            }
            for activity in Activity<MatchDialActivityAttributes>.activities {
                if activity.attributes.matchId == input.id {
                    await activity.update(input.content)
                    return activity.id
                }
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            return try Activity.request(attributes: input.attributes, content: input.content, pushType: nil).id
        }
        AsyncFunction("update") { (json: String) async throws -> Void in
            let input = try JSONDecoder().decode(ActivityInput.self, from: Data(json.utf8))
            for activity in Activity<MatchDialActivityAttributes>.activities where activity.attributes.matchId == input.id {
                if input.status == "finished" || input.kickoff.timeIntervalSinceNow < -4 * 3600 {
                    await activity.end(nil, dismissalPolicy: .immediate)
                } else {
                    await activity.update(input.content)
                }
            }
        }
        AsyncFunction("stop") { (id: String) async -> Void in
            for activity in Activity<MatchDialActivityAttributes>.activities where activity.attributes.matchId == id {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
    }
}

