import SwiftUI
import UserNotifications

private let remoteMatchesURLString = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json"
private let cacheKey = "watch_matches_cache_v1"
private let accentColor = Color(red: 0.05, green: 0.52, blue: 0.34)

struct WatchPayload: Codable {
    let updatedAt: String?
    let matches: [WatchMatch]
    let standings: [String: WatchStanding]?
}

struct WatchTeam: Codable {
    let id: String
    let name: String
    let shortName: String?
}

struct WatchMatch: Codable, Identifiable {
    let id: String
    let league: String
    let homeTeam: WatchTeam
    let awayTeam: WatchTeam
    let kickoffUTC: String
    let channel: String?
    let status: String?
    let displayClock: String?
    let homeScore: Int?
    let awayScore: Int?

    var kickoffDate: Date? {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = iso.date(from: kickoffUTC) { return d }
        iso.formatOptions = [.withInternetDateTime]
        return iso.date(from: kickoffUTC)
    }

    var shortTitle: String {
        let h = (homeTeam.shortName?.isEmpty == false ? homeTeam.shortName! : String(homeTeam.name.prefix(3)).uppercased())
        let a = (awayTeam.shortName?.isEmpty == false ? awayTeam.shortName! : String(awayTeam.name.prefix(3)).uppercased())
        return "\(h) – \(a)"
    }

    var timeTextTR: String {
        guard let d = kickoffDate else { return "" }
        let fmt = DateFormatter()
        fmt.locale = Locale(identifier: "tr_TR")
        fmt.timeZone = TimeZone(identifier: "Europe/Istanbul")
        fmt.dateFormat = "d MMM HH:mm"
        return fmt.string(from: d)
    }

    var scoreText: String? {
        guard let h = homeScore, let a = awayScore else { return nil }
        return "\(h)–\(a)"
    }

    var isLive: Bool {
        status == "live"
    }

    var isUpcomingOrLive: Bool {
        if status == "live" { return true }
        if status == "finished" { return false }
        guard let d = kickoffDate else { return true }
        return d.timeIntervalSinceNow > -7200
    }
}

struct WatchStanding: Codable, Identifiable {
    var id: String { teamId }
    let teamId: String
    let name: String
    let rank: Int
    let played: Int
    let points: Int
}

@MainActor
final class WatchStore: ObservableObject {
    @Published var matches: [WatchMatch] = []
    @Published var standings: [WatchStanding] = []
    @Published var loading = false
    @Published var statusMessage: String?
    @Published var notificationsAllowed = false

    init() {
        loadCache()
        Task {
            await refreshNotificationStatus()
            await refresh()
        }
    }

    private func loadCache() {
        guard let data = UserDefaults.standard.data(forKey: cacheKey) else { return }
        applyPayloadData(data)
    }

    private func applyPayloadData(_ data: Data) {
        guard let decoded = try? JSONDecoder().decode(WatchPayload.self, from: data) else { return }
        let upcoming = decoded.matches
            .filter { $0.isUpcomingOrLive }
            .sorted { lhs, rhs in
                if lhs.isLive != rhs.isLive { return lhs.isLive }
                return (lhs.kickoffDate ?? .distantFuture) < (rhs.kickoffDate ?? .distantFuture)
            }
        self.matches = Array(upcoming.prefix(20))
        if let table = decoded.standings {
            self.standings = table.values
                .filter { $0.rank > 0 }
                .sorted { $0.rank < $1.rank }
        }
    }

    func refresh() async {
        guard !loading, let url = URL(string: remoteMatchesURLString) else { return }
        loading = true
        defer { loading = false }
        do {
            var request = URLRequest(url: url)
            request.cachePolicy = .reloadIgnoringLocalCacheData
            request.timeoutInterval = 15
            let (data, response) = try await URLSession.shared.data(for: request)
            guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
                statusMessage = "Bağlantı hatası"
                return
            }
            UserDefaults.standard.set(data, forKey: cacheKey)
            applyPayloadData(data)
            statusMessage = nil
        } catch {
            statusMessage = "Güncellenemedi"
        }
    }

    func refreshNotificationStatus() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        notificationsAllowed = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
    }

    func requestAndScheduleTest() async {
        let center = UNUserNotificationCenter.current()
        do {
            let granted = try await center.requestAuthorization(options: [.alert, .sound])
            notificationsAllowed = granted
            guard granted else {
                statusMessage = "Bildirim izni kapalı"
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "MatchDial"
            content.body = "Apple Watch bildirimleri doğrudan MatchDial üzerinden aktif."
            content.sound = .default
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 8, repeats: false)
            let req = UNNotificationRequest(identifier: "matchdial-watch-direct-test", content: content, trigger: trigger)
            try await center.add(req)
            statusMessage = "Test 8 sn sonra gelecek"
        } catch {
            statusMessage = "Planlanamadı"
        }
    }

    func scheduleReminder(for match: WatchMatch) async {
        let center = UNUserNotificationCenter.current()
        do {
            let granted = try await center.requestAuthorization(options: [.alert, .sound])
            notificationsAllowed = granted
            guard granted else {
                statusMessage = "Bildirim izni kapalı"
                return
            }
            guard let kickoff = match.kickoffDate else { return }
            let alertDate = kickoff.addingTimeInterval(-15 * 60)
            let interval = alertDate.timeIntervalSinceNow
            guard interval > 5 else {
                statusMessage = "Maç çok yakın"
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "MatchDial · \(match.shortTitle)"
            let channel = (match.channel?.isEmpty == false ? match.channel! : "Yayın bekleniyor")
            content.body = "15 dk kaldı · \(match.timeTextTR) · \(channel)"
            content.sound = .default
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
            let req = UNNotificationRequest(identifier: "matchdial-watch-\(match.id)", content: content, trigger: trigger)
            try await center.add(req)
            statusMessage = "Hatırlatma kuruldu"
        } catch {
            statusMessage = "Kurulamadı"
        }
    }
}

struct ContentView: View {
    @StateObject private var store = WatchStore()

    var body: some View {
        TabView {
            matchesView
            standingsView
            notificationsView
        }
        .tabViewStyle(.page)
    }

    private var matchesView: some View {
        NavigationStack {
            List {
                if let msg = store.statusMessage {
                    Text(msg)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
                if store.matches.isEmpty {
                    Text(store.loading ? "Yükleniyor..." : "Maç bulunamadı")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                } else {
                    ForEach(store.matches) { match in
                        Button {
                            Task { await store.scheduleReminder(for: match) }
                        } label: {
                            VStack(alignment: .leading, spacing: 3) {
                                HStack {
                                    Text(match.shortTitle)
                                        .font(.headline)
                                        .lineLimit(1)
                                    Spacer()
                                    if match.isLive, let score = match.scoreText {
                                        Text(score)
                                            .font(.headline)
                                            .foregroundStyle(accentColor)
                                    }
                                }
                                HStack(spacing: 4) {
                                    if match.isLive {
                                        Text("CANLI \(match.displayClock ?? "")")
                                            .font(.caption2.bold())
                                            .foregroundStyle(accentColor)
                                    } else {
                                        Text(match.timeTextTR)
                                            .font(.caption2)
                                            .foregroundStyle(.secondary)
                                    }
                                    if let ch = match.channel, !ch.isEmpty {
                                        Text("· \(ch)")
                                            .font(.caption2)
                                            .foregroundStyle(.secondary)
                                            .lineLimit(1)
                                    }
                                }
                            }
                            .padding(.vertical, 2)
                        }
                    }
                }
            }
            .navigationTitle("MatchDial")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        Task { await store.refresh() }
                    } label: {
                        Image(systemName: "arrow.clockwise")
                    }
                    .disabled(store.loading)
                }
            }
        }
    }

    private var standingsView: some View {
        NavigationStack {
            List {
                if store.standings.isEmpty {
                    Text("Tablo verisi yok")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                } else {
                    ForEach(store.standings.prefix(18)) { row in
                        HStack(spacing: 6) {
                            Text("\(row.rank)")
                                .font(.caption2.monospacedDigit())
                                .foregroundStyle(.secondary)
                                .frame(width: 18, alignment: .trailing)
                            Text(row.name)
                                .font(.caption)
                                .lineLimit(1)
                            Spacer()
                            Text("\(row.points)P")
                                .font(.caption.bold().monospacedDigit())
                                .foregroundStyle(accentColor)
                        }
                    }
                }
            }
            .navigationTitle("Süper Lig")
        }
    }

    private var notificationsView: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    Label(
                        store.notificationsAllowed ? "Bildirimler açık" : "İzin gerekli",
                        systemImage: store.notificationsAllowed ? "bell.badge.fill" : "bell.slash"
                    )
                    .font(.footnote.bold())
                    .foregroundStyle(store.notificationsAllowed ? accentColor : .secondary)

                    Text("Bir maça dokunarak 15 dk öncesine doğrudan saat hatırlatması kurabilirsin.")
                        .font(.caption2)
                        .foregroundStyle(.secondary)

                    Button {
                        Task { await store.requestAndScheduleTest() }
                    } label: {
                        Text("Test Bildirimi (8 sn)")
                            .font(.footnote.bold())
                            .frame(maxWidth: .infinity)
                    }
                    .tint(accentColor)

                    if let msg = store.statusMessage {
                        Text(msg)
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding()
            }
            .navigationTitle("Bildirim")
        }
    }
}
