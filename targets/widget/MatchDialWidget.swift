import WidgetKit
import SwiftUI

private let appGroupID = "group.com.kaplanmustafa.matchdial"
private let widgetStorageKey = "widget_payload_v1"
private let remoteMatchesCacheKey = "remote_matches_cache_v1"
private let remoteMatchesURLString = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json"

struct WidgetMatch: Codable, Identifiable {
    let id: String
    let homeName: String?
    let awayName: String?
    let homeShort: String
    let awayShort: String
    let league: String?
    let leagueName: String
    let kickoffUTC: String?
    let kickoffText: String
    let channel: String
    let isFreeToAir: Bool?
    let isFavorite: Bool?

    var kickoffDate: Date? {
        guard let kickoffUTC else { return nil }
        let isoWithFractional = ISO8601DateFormatter()
        isoWithFractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let parsed = isoWithFractional.date(from: kickoffUTC) {
            return parsed
        }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        return iso.date(from: kickoffUTC)
    }

    var displayHome: String {
        homeShort.isEmpty ? (homeName ?? "?") : homeShort
    }

    var displayAway: String {
        awayShort.isEmpty ? (awayName ?? "?") : awayShort
    }

    var leagueColor: Color {
        switch league {
        case "champions_league":
            return Color(red: 0.23, green: 0.45, blue: 0.96)
        case "europa_league":
            return Color(red: 0.96, green: 0.50, blue: 0.14)
        case "conference_league":
            return Color(red: 0.12, green: 0.75, blue: 0.47)
        case "turkish_cup":
            return Color(red: 0.85, green: 0.27, blue: 0.43)
        default:
            return Color(red: 0.16, green: 0.78, blue: 0.52)
        }
    }

    var dateParts: (date: String, time: String) {
        let components = kickoffText.split(separator: " ")
        if components.count >= 3, let time = components.last {
            let dateStr = components.dropLast().joined(separator: " ")
            return (dateStr, String(time))
        }
        return (kickoffText, "")
    }
}

struct WidgetSharedPayload: Codable {
    let updatedAt: String?
    let language: String?
    let favoriteIds: [String]?
    let matches: [WidgetMatch]
}

// GitHub raw data/matches.json doğrudan çözümleme modelleri (App Group boşsa devreye girer)
private struct RemoteTeam: Codable {
    let id: String?
    let name: String
    let shortName: String?
    let country: String?
}

private struct RemoteMatchItem: Codable {
    let id: String
    let league: String
    let homeTeam: RemoteTeam
    let awayTeam: RemoteTeam
    let kickoffUTC: String
    let channel: String
    let isFreeToAir: Bool?
}

private struct RemoteMatchesPayload: Codable {
    let updatedAt: String?
    let matches: [RemoteMatchItem]
}

private func leagueDisplayName(_ league: String) -> String {
    switch league {
    case "super_lig":
        return "Süper Lig"
    case "champions_league":
        return "UCL"
    case "europa_league":
        return "UEL"
    case "conference_league":
        return "UECL"
    case "turkish_cup":
        return "ZTK"
    default:
        return "Maç"
    }
}

private func parseISODate(_ value: String) -> Date? {
    let isoFrac = ISO8601DateFormatter()
    isoFrac.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let d = isoFrac.date(from: value) {
        return d
    }
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime]
    return iso.date(from: value)
}

private func formatIstanbulText(_ isoString: String) -> String {
    guard let date = parseISODate(isoString) else { return isoString }
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "tr_TR")
    formatter.timeZone = TimeZone(identifier: "Europe/Istanbul") ?? TimeZone(secondsFromGMT: 3 * 3600)
    formatter.dateFormat = "d MMM HH:mm"
    return formatter.string(from: date)
}

private func convertRemotePayload(_ remote: RemoteMatchesPayload, now: Date) -> [WidgetMatch] {
    let cutoff = now.addingTimeInterval(-110 * 60)
    let sorted = remote.matches.sorted { $0.kickoffUTC < $1.kickoffUTC }
    let upcoming = sorted.filter { item in
        guard let d = parseISODate(item.kickoffUTC) else { return true }
        return d >= cutoff
    }
    let source = upcoming.isEmpty ? sorted : upcoming
    return Array(source.prefix(6)).map { item in
        let isTR = item.homeTeam.country == "TR" || item.awayTeam.country == "TR"
        let homeShort = (item.homeTeam.shortName?.isEmpty == false)
            ? item.homeTeam.shortName!
            : String(item.homeTeam.name.prefix(3)).uppercased()
        let awayShort = (item.awayTeam.shortName?.isEmpty == false)
            ? item.awayTeam.shortName!
            : String(item.awayTeam.name.prefix(3)).uppercased()
        return WidgetMatch(
            id: item.id,
            homeName: item.homeTeam.name,
            awayName: item.awayTeam.name,
            homeShort: homeShort,
            awayShort: awayShort,
            league: item.league,
            leagueName: leagueDisplayName(item.league),
            kickoffUTC: item.kickoffUTC,
            kickoffText: formatIstanbulText(item.kickoffUTC),
            channel: item.channel,
            isFreeToAir: item.isFreeToAir,
            isFavorite: isTR
        )
    }
}

struct NextMatchEntry: TimelineEntry {
    let date: Date
    let matches: [WidgetMatch]
    let isPlaceholderData: Bool
}

struct NextMatchProvider: TimelineProvider {
    private static let samples = [
        WidgetMatch(
            id: "sample-1",
            homeName: "Galatasaray",
            awayName: "Fenerbahçe",
            homeShort: "GS",
            awayShort: "FB",
            league: "super_lig",
            leagueName: "Süper Lig",
            kickoffUTC: nil,
            kickoffText: "3 Oca 20:00",
            channel: "beIN Sports 1",
            isFreeToAir: false,
            isFavorite: true
        ),
        WidgetMatch(
            id: "sample-2",
            homeName: "Galatasaray",
            awayName: "Real Madrid",
            homeShort: "GS",
            awayShort: "RMA",
            league: "champions_league",
            leagueName: "UCL",
            kickoffUTC: nil,
            kickoffText: "19 Oca 23:00",
            channel: "TRT 1",
            isFreeToAir: true,
            isFavorite: true
        ),
    ]

    private func loadAppGroupMatches(now: Date) -> [WidgetMatch]? {
        guard
            let defaults = UserDefaults(suiteName: appGroupID),
            let raw = defaults.string(forKey: widgetStorageKey),
            let data = raw.data(using: .utf8),
            let payload = try? JSONDecoder().decode(WidgetSharedPayload.self, from: data),
            !payload.matches.isEmpty
        else {
            return nil
        }

        let cutoff = now.addingTimeInterval(-110 * 60)
        let upcoming = payload.matches.filter { match in
            guard let kickoffDate = match.kickoffDate else { return true }
            return kickoffDate >= cutoff
        }
        return upcoming.isEmpty ? payload.matches : upcoming
    }

    private func loadCachedRemoteMatches(now: Date) -> [WidgetMatch]? {
        guard
            let data = UserDefaults.standard.data(forKey: remoteMatchesCacheKey),
            let remote = try? JSONDecoder().decode(RemoteMatchesPayload.self, from: data),
            !remote.matches.isEmpty
        else {
            return nil
        }
        return convertRemotePayload(remote, now: now)
    }

    private func fetchRemoteMatches(now: Date, completion: @escaping ([WidgetMatch]?) -> Void) {
        guard let url = URL(string: remoteMatchesURLString) else {
            completion(nil)
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        URLSession.shared.dataTask(with: request) { data, response, error in
            guard
                error == nil,
                let http = response as? HTTPURLResponse,
                (200...299).contains(http.statusCode),
                let data = data,
                let remote = try? JSONDecoder().decode(RemoteMatchesPayload.self, from: data),
                !remote.matches.isEmpty
            else {
                completion(nil)
                return
            }
            UserDefaults.standard.set(data, forKey: remoteMatchesCacheKey)
            completion(convertRemotePayload(remote, now: now))
        }.resume()
    }

    func placeholder(in context: Context) -> NextMatchEntry {
        NextMatchEntry(date: Date(), matches: Self.samples, isPlaceholderData: true)
    }

    func getSnapshot(in context: Context, completion: @escaping (NextMatchEntry) -> Void) {
        let now = Date()
        if let groupMatches = loadAppGroupMatches(now: now) {
            completion(NextMatchEntry(date: now, matches: groupMatches, isPlaceholderData: false))
            return
        }
        if let cached = loadCachedRemoteMatches(now: now) {
            completion(NextMatchEntry(date: now, matches: cached, isPlaceholderData: false))
            return
        }
        completion(NextMatchEntry(date: now, matches: Self.samples, isPlaceholderData: true))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NextMatchEntry>) -> Void) {
        let now = Date()
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 30, to: now) ?? now.addingTimeInterval(1800)

        if let groupMatches = loadAppGroupMatches(now: now) {
            let entry = NextMatchEntry(date: now, matches: groupMatches, isPlaceholderData: false)
            completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
            return
        }

        // App Group boşsa doğrudan GitHub'dan güncel data/matches.json verisini çek
        fetchRemoteMatches(now: now) { remoteMatches in
            if let remoteMatches, !remoteMatches.isEmpty {
                let entry = NextMatchEntry(date: now, matches: remoteMatches, isPlaceholderData: false)
                completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
                return
            }
            if let cached = self.loadCachedRemoteMatches(now: now) {
                let entry = NextMatchEntry(date: now, matches: cached, isPlaceholderData: false)
                completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
                return
            }
            let retry = Calendar.current.date(byAdding: .minute, value: 10, to: now) ?? now.addingTimeInterval(600)
            let entry = NextMatchEntry(date: now, matches: Self.samples, isPlaceholderData: true)
            completion(Timeline(entries: [entry], policy: .after(retry)))
        }
    }
}

@main
struct MatchDialWidgetBundle: WidgetBundle {
    var body: some Widget {
        NextMatchWidget()
    }
}

private struct TeamBadge: View {
    let code: String
    let accent: Color
    let size: CGFloat

    var body: some View {
        Text(code.prefix(3))
            .font(.system(size: size * 0.34, weight: .heavy, design: .rounded))
            .foregroundStyle(.white)
            .minimumScaleFactor(0.65)
            .lineLimit(1)
            .frame(width: size, height: size)
            .background(
                Circle()
                    .fill(
                        LinearGradient(
                            colors: [accent.opacity(0.45), .white.opacity(0.10)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
            )
            .overlay(
                Circle()
                    .stroke(.white.opacity(0.22), lineWidth: 1)
            )
    }
}

private struct ChannelBadge: View {
    let channel: String
    let isFree: Bool
    let compact: Bool

    var body: some View {
        HStack(spacing: 3) {
            Image(systemName: isFree ? "dot.radiowaves.left.and.right" : "tv.fill")
                .font(.system(size: compact ? 8 : 9, weight: .bold))
            Text(channel)
                .font(.system(size: compact ? 10 : 11, weight: .bold, design: .rounded))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .padding(.horizontal, compact ? 7 : 9)
        .padding(.vertical, compact ? 3 : 4)
        .foregroundStyle(isFree ? Color(red: 0.45, green: 0.98, blue: 0.72) : .white)
        .background(
            Capsule()
                .fill(isFree ? Color(red: 0.10, green: 0.65, blue: 0.42).opacity(0.32) : .white.opacity(0.14))
        )
        .overlay(
            Capsule()
                .stroke(isFree ? Color(red: 0.35, green: 0.95, blue: 0.68).opacity(0.45) : .white.opacity(0.22), lineWidth: 0.8)
        )
    }
}

private func countdownBadge(for match: WidgetMatch, now: Date) -> String? {
    guard let kickoff = match.kickoffDate else { return nil }
    let diff = Int(kickoff.timeIntervalSince(now))
    if diff <= -6300 { return nil }
    if diff <= 0 { return "CANLI" }
    let days = diff / 86400
    let hours = (diff % 86400) / 3600
    let mins = max(1, (diff % 3600) / 60)
    if days > 0 { return "\(days)g \(hours)s" }
    if hours > 0 { return "\(hours)s \(mins)d" }
    return "\(mins)d"
}

struct NextMatchWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: NextMatchEntry

    var body: some View {
        switch family {
        case .systemMedium:
            mediumView
        case .accessoryRectangular:
            rectangularView
        case .accessoryInline:
            inlineView
        default:
            smallView
        }
    }

    private var smallView: some View {
        VStack(alignment: .leading, spacing: 6) {
            if let first = entry.matches.first {
                HStack(spacing: 4) {
                    Circle()
                        .fill(first.leagueColor)
                        .frame(width: 6, height: 6)
                    Text(first.leagueName)
                        .font(.system(size: 10, weight: .bold, design: .rounded))
                        .foregroundStyle(.white.opacity(0.82))
                        .lineLimit(1)
                    Spacer(minLength: 2)
                    if first.isFavorite == true {
                        Image(systemName: "star.fill")
                            .font(.system(size: 9))
                            .foregroundStyle(Color(red: 1.0, green: 0.82, blue: 0.25))
                    }
                }

                Spacer(minLength: 0)

                HStack(spacing: 6) {
                    TeamBadge(code: first.displayHome, accent: first.leagueColor, size: 32)
                    Text("VS")
                        .font(.system(size: 9, weight: .heavy, design: .rounded))
                        .foregroundStyle(.white.opacity(0.45))
                    TeamBadge(code: first.displayAway, accent: first.leagueColor, size: 32)
                    Spacer(minLength: 0)
                }

                let parts = first.dateParts
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    if !parts.time.isEmpty {
                        Text(parts.time)
                            .font(.system(size: 16, weight: .heavy, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(.white)
                    }
                    Text(parts.date)
                        .font(.system(size: 11, weight: .semibold, design: .rounded))
                        .foregroundStyle(.white.opacity(0.72))
                        .lineLimit(1)
                }

                ChannelBadge(
                    channel: first.channel,
                    isFree: first.isFreeToAir == true,
                    compact: true
                )
            } else {
                Text("MatchDial")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(.white)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var mediumView: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let first = entry.matches.first {
                // Header Row
                HStack(spacing: 6) {
                    Circle()
                        .fill(first.leagueColor)
                        .frame(width: 7, height: 7)
                    Text(first.leagueName)
                        .font(.system(size: 11, weight: .bold, design: .rounded))
                        .foregroundStyle(.white.opacity(0.85))
                        .lineLimit(1)
                    if first.isFavorite == true {
                        Image(systemName: "star.fill")
                            .font(.system(size: 9))
                            .foregroundStyle(Color(red: 1.0, green: 0.82, blue: 0.25))
                    }
                    Spacer()
                    if let cd = countdownBadge(for: first, now: entry.date) {
                        Text(cd)
                            .font(.system(size: 10, weight: .heavy, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(cd == "CANLI" ? Color(red: 1.0, green: 0.38, blue: 0.42) : first.leagueColor)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 2)
                            .background(.white.opacity(0.10), in: Capsule())
                    }
                    ChannelBadge(
                        channel: first.channel,
                        isFree: first.isFreeToAir == true,
                        compact: false
                    )
                }

                // Featured Match Scoreboard
                let parts = first.dateParts
                HStack(spacing: 10) {
                    HStack(spacing: 8) {
                        TeamBadge(code: first.displayHome, accent: first.leagueColor, size: 38)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(first.displayHome)
                                .font(.system(size: 17, weight: .heavy, design: .rounded))
                                .foregroundStyle(.white)
                            if let homeName = first.homeName {
                                Text(homeName)
                                    .font(.system(size: 10, weight: .medium))
                                    .foregroundStyle(.white.opacity(0.60))
                                    .lineLimit(1)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    VStack(spacing: 1) {
                        if !parts.time.isEmpty {
                            Text(parts.time)
                                .font(.system(size: 17, weight: .heavy, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(.white)
                        }
                        Text(parts.date)
                            .font(.system(size: 10, weight: .semibold, design: .rounded))
                            .foregroundStyle(.white.opacity(0.68))
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 6)

                    HStack(spacing: 8) {
                        VStack(alignment: .trailing, spacing: 1) {
                            Text(first.displayAway)
                                .font(.system(size: 17, weight: .heavy, design: .rounded))
                                .foregroundStyle(.white)
                            if let awayName = first.awayName {
                                Text(awayName)
                                    .font(.system(size: 10, weight: .medium))
                                    .foregroundStyle(.white.opacity(0.60))
                                    .lineLimit(1)
                            }
                        }
                        TeamBadge(code: first.displayAway, accent: first.leagueColor, size: 38)
                    }
                    .frame(maxWidth: .infinity, alignment: .trailing)
                }

                let upcoming = Array(entry.matches.dropFirst().prefix(2))
                if !upcoming.isEmpty {
                    Rectangle()
                        .fill(.white.opacity(0.12))
                        .frame(height: 1)

                    VStack(spacing: 5) {
                        ForEach(upcoming) { match in
                            HStack(spacing: 7) {
                                RoundedRectangle(cornerRadius: 2)
                                    .fill(match.leagueColor)
                                    .frame(width: 3, height: 14)
                                Text("\(match.displayHome) – \(match.displayAway)")
                                    .font(.system(size: 12, weight: .bold, design: .rounded))
                                    .foregroundStyle(.white.opacity(0.95))
                                    .lineLimit(1)
                                Text(match.kickoffText)
                                    .font(.system(size: 11, weight: .medium, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.62))
                                    .lineLimit(1)
                                Spacer(minLength: 4)
                                HStack(spacing: 3) {
                                    Circle()
                                        .fill(match.isFreeToAir == true ? Color(red: 0.35, green: 0.95, blue: 0.68) : .white.opacity(0.45))
                                        .frame(width: 5, height: 5)
                                    Text(match.channel)
                                        .font(.system(size: 11, weight: .bold, design: .rounded))
                                        .foregroundStyle(match.isFreeToAir == true ? Color(red: 0.55, green: 0.98, blue: 0.78) : .white.opacity(0.88))
                                        .lineLimit(1)
                                }
                            }
                        }
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var rectangularView: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let first = entry.matches.first {
                HStack(spacing: 4) {
                    Image(systemName: "sportscourt.fill")
                        .font(.system(size: 9))
                    Text(first.leagueName)
                        .font(.caption2.weight(.bold))
                        .lineLimit(1)
                }
                .foregroundStyle(.secondary)
                Text("\(first.displayHome) – \(first.displayAway)")
                    .font(.headline.weight(.heavy))
                    .lineLimit(1)
                Text("\(first.kickoffText) • \(first.channel)")
                    .font(.caption2.weight(.medium))
                    .monospacedDigit()
                    .lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var inlineView: some View {
        if let first = entry.matches.first {
            Text("\(first.displayHome)-\(first.displayAway) • \(first.channel)")
        } else {
            Text("MatchDial")
        }
    }
}

struct NextMatchWidget: Widget {
    let kind = "MatchDialNextMatch"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NextMatchProvider()) { entry in
            let accent = entry.matches.first?.leagueColor ?? Color(red: 0.16, green: 0.78, blue: 0.52)
            NextMatchWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    ZStack {
                        LinearGradient(
                            colors: [
                                Color(red: 0.05, green: 0.08, blue: 0.11),
                                Color(red: 0.09, green: 0.13, blue: 0.17),
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                        RadialGradient(
                            colors: [accent.opacity(0.32), .clear],
                            center: .topLeading,
                            startRadius: 10,
                            endRadius: 210
                        )
                        RadialGradient(
                            colors: [accent.opacity(0.14), .clear],
                            center: .bottomTrailing,
                            startRadius: 10,
                            endRadius: 160
                        )
                    }
                }
        }
        .configurationDisplayName("MatchDial")
        .description("Sıradaki maç tarihini ve yayın kanalını gösterir.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}
