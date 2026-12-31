import AppIntents
import SwiftUI
import WidgetKit

private let appGroupID = "group.com.kaplanmustafa.matchdial"
private let storageKey = "widget_payload_v1"
private let selectedTeamKey = "widget_selected_team_v1"
private let cachedRemoteKey = "widget_remote_cache_v2"
private let remoteMatchesURLString = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json"

enum WidgetTeamOption: String, AppEnum {
    case appDefault = "app_default"
    case all = "all"
    case galatasaray = "galatasaray"
    case fenerbahce = "fenerbahce"
    case besiktas = "besiktas"
    case trabzonspor = "trabzonspor"
    case basaksehir = "basaksehir"
    case samsunspor = "samsunspor"
    case konyaspor = "konyaspor"
    case goztepe = "goztepe"

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Takım"

    static var caseDisplayRepresentations: [WidgetTeamOption: DisplayRepresentation] = [
        .appDefault: "Uygulamadan Seç",
        .all: "Tümü / Favoriler",
        .galatasaray: "Galatasaray",
        .fenerbahce: "Fenerbahçe",
        .besiktas: "Beşiktaş",
        .trabzonspor: "Trabzonspor",
        .basaksehir: "Başakşehir",
        .samsunspor: "Samsunspor",
        .konyaspor: "Konyaspor",
        .goztepe: "Göztepe",
    ]

    var keywords: [String] {
        switch self {
        case .appDefault, .all: return []
        case .galatasaray: return ["galatasaray", "gal"]
        case .fenerbahce: return ["fenerbahce", "fenerbahçe", "fen", "fb"]
        case .besiktas: return ["besiktas", "beşiktaş", "bes", "bjk"]
        case .trabzonspor: return ["trabzonspor", "tra", "ts"]
        case .basaksehir: return ["basaksehir", "başakşehir", "istanbul bb", "ibb", "bfk"]
        case .samsunspor: return ["samsunspor", "sam"]
        case .konyaspor: return ["konyaspor", "kon"]
        case .goztepe: return ["goztepe", "göztepe", "goz"]
        }
    }
}

struct SelectTeamIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Widget Takımı"
    static var description = IntentDescription("Varsayılan olarak uygulamadaki seçili takımı kullanır; istersen bu widget'a özel başka bir takım seçebilirsin.")

    @Parameter(title: "Takım", default: .appDefault)
    var team: WidgetTeamOption
}

struct TeamPalette {
    let accentBg: Color
    let accentText: Color
    let accentMuted: Color
    let darkBg: Color
    let darkText: Color
    let darkMuted: Color
    let divider: Color
}

private func paletteForTeamKey(_ key: String) -> TeamPalette {
    let k = key.lowercased()
    if k.contains("galatasaray") {
        return TeamPalette(
            accentBg: Color(red: 0.99, green: 0.72, blue: 0.04),
            accentText: Color(red: 0.28, green: 0.05, blue: 0.09),
            accentMuted: Color(red: 0.42, green: 0.14, blue: 0.12),
            darkBg: Color(red: 0.31, green: 0.06, blue: 0.11),
            darkText: .white,
            darkMuted: Color.white.opacity(0.76),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("fenerbahce") || k.contains("fenerbahçe") {
        return TeamPalette(
            accentBg: Color(red: 1.00, green: 0.84, blue: 0.05),
            accentText: Color(red: 0.05, green: 0.12, blue: 0.28),
            accentMuted: Color(red: 0.12, green: 0.22, blue: 0.42),
            darkBg: Color(red: 0.05, green: 0.12, blue: 0.28),
            darkText: .white,
            darkMuted: Color.white.opacity(0.76),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("besiktas") || k.contains("beşiktaş") {
        return TeamPalette(
            accentBg: Color(red: 0.92, green: 0.93, blue: 0.95),
            accentText: Color(red: 0.08, green: 0.08, blue: 0.10),
            accentMuted: Color(red: 0.28, green: 0.30, blue: 0.34),
            darkBg: Color(red: 0.08, green: 0.09, blue: 0.11),
            darkText: .white,
            darkMuted: Color.white.opacity(0.72),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("trabzonspor") {
        return TeamPalette(
            accentBg: Color(red: 0.36, green: 0.72, blue: 0.90),
            accentText: Color(red: 0.26, green: 0.04, blue: 0.13),
            accentMuted: Color(red: 0.34, green: 0.10, blue: 0.20),
            darkBg: Color(red: 0.32, green: 0.05, blue: 0.15),
            darkText: .white,
            darkMuted: Color.white.opacity(0.76),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("konyaspor") {
        return TeamPalette(
            accentBg: Color(red: 0.93, green: 0.96, blue: 0.93),
            accentText: Color(red: 0.05, green: 0.32, blue: 0.18),
            accentMuted: Color(red: 0.18, green: 0.42, blue: 0.28),
            darkBg: Color(red: 0.05, green: 0.30, blue: 0.17),
            darkText: .white,
            darkMuted: Color.white.opacity(0.78),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("goztepe") || k.contains("göztepe") {
        return TeamPalette(
            accentBg: Color(red: 0.98, green: 0.76, blue: 0.08),
            accentText: Color(red: 0.42, green: 0.05, blue: 0.08),
            accentMuted: Color(red: 0.50, green: 0.12, blue: 0.14),
            darkBg: Color(red: 0.50, green: 0.05, blue: 0.10),
            darkText: .white,
            darkMuted: Color.white.opacity(0.78),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("basaksehir") || k.contains("başakşehir") || k.contains("istanbul bb") {
        return TeamPalette(
            accentBg: Color(red: 0.96, green: 0.44, blue: 0.11),
            accentText: Color(red: 0.06, green: 0.12, blue: 0.26),
            accentMuted: Color(red: 0.18, green: 0.22, blue: 0.36),
            darkBg: Color(red: 0.07, green: 0.12, blue: 0.27),
            darkText: .white,
            darkMuted: Color.white.opacity(0.76),
            divider: Color.white.opacity(0.14)
        )
    } else if k.contains("samsunspor") {
        return TeamPalette(
            accentBg: Color(red: 0.96, green: 0.96, blue: 0.97),
            accentText: Color(red: 0.55, green: 0.06, blue: 0.10),
            accentMuted: Color(red: 0.62, green: 0.18, blue: 0.22),
            darkBg: Color(red: 0.52, green: 0.05, blue: 0.10),
            darkText: .white,
            darkMuted: Color.white.opacity(0.78),
            divider: Color.white.opacity(0.14)
        )
    } else {
        return TeamPalette(
            accentBg: Color(red: 0.16, green: 0.76, blue: 0.51),
            accentText: Color(red: 0.04, green: 0.15, blue: 0.11),
            accentMuted: Color(red: 0.08, green: 0.24, blue: 0.17),
            darkBg: Color(red: 0.07, green: 0.10, blue: 0.14),
            darkText: .white,
            darkMuted: Color.white.opacity(0.74),
            divider: Color.white.opacity(0.14)
        )
    }
}

private func normalizeTR(_ s: String) -> String {
    s.lowercased()
        .replacingOccurrences(of: "ğ", with: "g")
        .replacingOccurrences(of: "ü", with: "u")
        .replacingOccurrences(of: "ş", with: "s")
        .replacingOccurrences(of: "ı", with: "i")
        .replacingOccurrences(of: "ö", with: "o")
        .replacingOccurrences(of: "ç", with: "c")
}

private func matchesTeamKey(_ match: WidgetMatch, key: String) -> Bool {
    if key.isEmpty || key == "all" { return true }
    let normKey = normalizeTR(key)
    let home = normalizeTR(match.homeName)
    let away = normalizeTR(match.awayName)
    let homeShort = normalizeTR(match.homeShort)
    let awayShort = normalizeTR(match.awayShort)
    let homeId = normalizeTR(match.homeId ?? "")
    let awayId = normalizeTR(match.awayId ?? "")

    if homeId == normKey || awayId == normKey { return true }
    if home.contains(normKey) || away.contains(normKey) { return true }
    if normKey.contains("basaksehir") && (home.contains("istanbul bb") || away.contains("istanbul bb")) { return true }
    return homeShort == normKey || awayShort == normKey
}

struct TeamRecentResultItem: Codable, Identifiable {
    let id: String
    let opponent: String
    let homeAway: String
    let teamScore: Int
    let opponentScore: Int
    let result: String // "W", "D", "L"
    let kickoffUTC: String
    let league: String
}

struct WidgetMatch: Codable, Identifiable {
    let id: String
    let homeId: String?
    let awayId: String?
    let homeName: String
    let awayName: String
    let homeShort: String
    let awayShort: String
    let league: String
    let leagueName: String
    let kickoffUTC: String
    let kickoffText: String
    let channel: String
    let isFreeToAir: Bool
    let isFavorite: Bool
    let status: String?
    let homeScore: Int?
    let awayScore: Int?
    let displayClock: String?

    var kickoffDate: Date? {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: kickoffUTC) { return d }
        f.formatOptions = [.withInternetDateTime]
        return f.date(from: kickoffUTC)
    }

    var shortDateTR: String {
        guard let d = kickoffDate else { return kickoffText }
        let df = DateFormatter()
        df.locale = Locale(identifier: "tr_TR")
        df.timeZone = TimeZone(identifier: "Europe/Istanbul")
        df.dateFormat = "d MMM EEE"
        return df.string(from: d).replacingOccurrences(of: ".", with: "")
    }

    var timeTR: String {
        guard let d = kickoffDate else { return "" }
        let df = DateFormatter()
        df.locale = Locale(identifier: "tr_TR")
        df.timeZone = TimeZone(identifier: "Europe/Istanbul")
        df.dateFormat = "HH:mm"
        return df.string(from: d)
    }

    var countdownTR: String {
        if let st = status, st == "live" {
            return displayClock.map { "CANLI \($0)" } ?? "CANLI"
        }
        guard let d = kickoffDate else { return "" }
        let diff = Int(d.timeIntervalSinceNow)
        if status == "finished" { return "Maç bitti" }
        if diff <= 0 { return "Başlama saati geçti" }
        let days = diff / 86400
        let hours = (diff % 86400) / 3600
        if days >= 1 { return "\(days) gün kaldı" }
        if hours >= 1 { return "\(hours) saat kaldı" }
        let mins = max(1, (diff % 3600) / 60)
        return "\(mins) dk kaldı"
    }

    var shortChannel: String {
        if channel.lowercased().contains("bein") { return "beIN Sports" }
        if channel.lowercased().contains("trt") && channel.lowercased().contains("tabii") { return "TRT/tabii" }
        return channel
    }

    func opponentAndVenue(forTeamKey key: String) -> (opponent: String, venue: String) {
        let normKey = normalizeTR(key)
        if !normKey.isEmpty && normKey != "all" {
            let hMatch = normalizeTR(homeId ?? "") == normKey
                || normalizeTR(homeName).contains(normKey)
                || (normKey.contains("basaksehir") && normalizeTR(homeName).contains("istanbul bb"))
            if hMatch {
                return (awayName, "iç saha")
            }
            let aMatch = normalizeTR(awayId ?? "") == normKey
                || normalizeTR(awayName).contains(normKey)
                || (normKey.contains("basaksehir") && normalizeTR(awayName).contains("istanbul bb"))
            if aMatch {
                return (homeName, "deplasman")
            }
        }
        return ("\(homeName) - \(awayName)", "")
    }
}

struct WidgetSharedPayload: Codable {
    let updatedAt: String
    let language: String
    let favoriteIds: [String]
    let selectedTeamId: String?
    let selectedTeamName: String?
    let recentResults: [String: [TeamRecentResultItem]]?
    let matches: [WidgetMatch]
}

private struct RemoteTeam: Codable {
    let id: String
    let name: String
    let shortName: String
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
    let status: String?
    let homeScore: Int?
    let awayScore: Int?
    let displayClock: String?
}

private struct RemoteMatchesPayload: Codable {
    let updatedAt: String?
    let season: String?
    let matches: [RemoteMatchItem]
    let recentResults: [String: [TeamRecentResultItem]]?
}

private func leagueDisplayName(_ key: String) -> String {
    switch key {
    case "super_lig": return "Süper Lig"
    case "champions_league": return "Şampiyonlar Ligi"
    case "europa_league": return "Avrupa Ligi"
    case "conference_league": return "Konferans Ligi"
    case "turkish_cup": return "Ziraat Türkiye Kupası"
    case "super_cup": return "Süper Kupa"
    default: return "Futbol"
    }
}

private func formatKickoffTR(_ iso: String) -> String {
    let parser = ISO8601DateFormatter()
    parser.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let date = parser.date(from: iso) ?? {
        parser.formatOptions = [.withInternetDateTime]
        return parser.date(from: iso)
    }()
    guard let d = date else { return iso }
    let df = DateFormatter()
    df.locale = Locale(identifier: "tr_TR")
    df.timeZone = TimeZone(identifier: "Europe/Istanbul")
    df.dateFormat = "d MMM HH:mm"
    return df.string(from: d)
}

private func convertRemoteToWidget(_ remote: RemoteMatchesPayload, favorites: [String]) -> ([WidgetMatch], [String: [TeamRecentResultItem]]) {
    let cutoff = Date().addingTimeInterval(-120 * 60)
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime]

    let sorted = remote.matches.sorted { $0.kickoffUTC < $1.kickoffUTC }
    let upcoming = sorted.filter {
        guard let d = iso.date(from: $0.kickoffUTC) else { return true }
        return d >= cutoff
    }
    let source = upcoming.isEmpty ? sorted : upcoming
    let favSet = Set(favorites)

    let converted = source.map { m in
        let isFav = favSet.contains(m.homeTeam.id) || favSet.contains(m.awayTeam.id)
        return WidgetMatch(
            id: m.id,
            homeId: m.homeTeam.id,
            awayId: m.awayTeam.id,
            homeName: m.homeTeam.name,
            awayName: m.awayTeam.name,
            homeShort: m.homeTeam.shortName,
            awayShort: m.awayTeam.shortName,
            league: m.league,
            leagueName: leagueDisplayName(m.league),
            kickoffUTC: m.kickoffUTC,
            kickoffText: formatKickoffTR(m.kickoffUTC),
            channel: m.channel,
            isFreeToAir: m.isFreeToAir ?? false,
            isFavorite: isFav,
            status: m.status,
            homeScore: m.homeScore,
            awayScore: m.awayScore,
            displayClock: m.displayClock
        )
    }
    return (converted, remote.recentResults ?? [:])
}

struct NextMatchEntry: TimelineEntry {
    let date: Date
    let activeTeamKey: String
    let activeTeamName: String
    let matches: [WidgetMatch]
    let recentResults: [TeamRecentResultItem]
}

struct NextMatchProvider: AppIntentTimelineProvider {
    private let defaultFavorites = ["galatasaray", "fenerbahce", "besiktas"]

    private func loadAppGroupPayload() -> WidgetSharedPayload? {
        guard let defaults = UserDefaults(suiteName: appGroupID),
              let raw = defaults.string(forKey: storageKey),
              let data = raw.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(WidgetSharedPayload.self, from: data)
    }

    private func loadAppSelectedTeamKey(from payload: WidgetSharedPayload?) -> String {
        if let defaults = UserDefaults(suiteName: appGroupID),
           let key = defaults.string(forKey: selectedTeamKey),
           !key.isEmpty {
            return key
        }
        return payload?.selectedTeamId ?? "all"
    }

    private func loadCachedRemote() -> RemoteMatchesPayload? {
        if let defaults = UserDefaults(suiteName: appGroupID),
           let raw = defaults.string(forKey: cachedRemoteKey),
           let data = raw.data(using: .utf8),
           let decoded = try? JSONDecoder().decode(RemoteMatchesPayload.self, from: data) {
            return decoded
        }
        if let raw = UserDefaults.standard.string(forKey: cachedRemoteKey),
           let data = raw.data(using: .utf8),
           let decoded = try? JSONDecoder().decode(RemoteMatchesPayload.self, from: data) {
            return decoded
        }
        return nil
    }

    private func saveCachedRemote(_ data: Data) {
        guard let str = String(data: data, encoding: .utf8) else { return }
        if let defaults = UserDefaults(suiteName: appGroupID) {
            defaults.set(str, forKey: cachedRemoteKey)
        }
        UserDefaults.standard.set(str, forKey: cachedRemoteKey)
    }

    private func filterForTeam(_ list: [WidgetMatch], teamKey: String, favorites: [String]) -> [WidgetMatch] {
        if !teamKey.isEmpty && teamKey != "all" {
            let matched = list.filter { matchesTeamKey($0, key: teamKey) }
            if !matched.isEmpty { return matched }
        }
        let favSet = Set(favorites)
        let favs = list.filter {
            $0.isFavorite || favSet.contains($0.homeId ?? "") || favSet.contains($0.awayId ?? "")
        }
        let others = list.filter {
            !($0.isFavorite || favSet.contains($0.homeId ?? "") || favSet.contains($0.awayId ?? ""))
        }
        return favs.isEmpty ? list : (favs + others)
    }

    private func resolveTeamKey(intent: SelectTeamIntent, appPayload: WidgetSharedPayload?) -> String {
        if intent.team == .appDefault {
            return loadAppSelectedTeamKey(from: appPayload)
        }
        return intent.team.rawValue
    }

    private func resolveRecentResults(
        teamKey: String,
        allResults: [String: [TeamRecentResultItem]]
    ) -> [TeamRecentResultItem] {
        let normKey = normalizeTR(teamKey)
        guard !normKey.isEmpty, normKey != "all" else { return [] }
        if let exact = allResults[teamKey], !exact.isEmpty { return exact }
        if let exactNorm = allResults[normKey], !exactNorm.isEmpty { return exactNorm }
        for (k, v) in allResults where normalizeTR(k).contains(normKey) || normKey.contains(normalizeTR(k)) {
            if !v.isEmpty { return v }
        }
        return []
    }

    private func buildEntry(
        intent: SelectTeamIntent,
        appPayload: WidgetSharedPayload?,
        remote: RemoteMatchesPayload?
    ) -> NextMatchEntry {
        let favs = appPayload?.favoriteIds ?? defaultFavorites
        let teamKey = resolveTeamKey(intent: intent, appPayload: appPayload)

        var pool: [WidgetMatch] = []
        var allRecent: [String: [TeamRecentResultItem]] = [:]

        if let r = remote {
            let (converted, rr) = convertRemoteToWidget(r, favorites: favs)
            pool = converted
            allRecent = rr
        } else if let p = appPayload, !p.matches.isEmpty {
            pool = p.matches
            allRecent = p.recentResults ?? [:]
        }

        if allRecent.isEmpty, let rr = appPayload?.recentResults {
            allRecent = rr
        }

        let ordered = filterForTeam(pool, teamKey: teamKey, favorites: favs)
        let recent = resolveRecentResults(teamKey: teamKey, allResults: allRecent)
        let teamName: String
        if let first = ordered.first, teamKey != "all" {
            let normKey = normalizeTR(teamKey)
            if normalizeTR(first.homeId ?? "") == normKey || normalizeTR(first.homeName).contains(normKey) {
                teamName = first.homeName
            } else if normalizeTR(first.awayId ?? "") == normKey || normalizeTR(first.awayName).contains(normKey) {
                teamName = first.awayName
            } else {
                teamName = appPayload?.selectedTeamName ?? teamKey
            }
        } else {
            teamName = "MatchDial"
        }

        return NextMatchEntry(
            date: Date(),
            activeTeamKey: teamKey,
            activeTeamName: teamName,
            matches: ordered,
            recentResults: Array(recent.suffix(5))
        )
    }

    private func fetchRemoteFixtures() async -> RemoteMatchesPayload? {
        guard let url = URL(string: remoteMatchesURLString) else { return nil }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        do {
            let (data, response) = try await URLSession.shared.data(for: req)
            if let http = response as? HTTPURLResponse, http.statusCode == 200,
               let decoded = try? JSONDecoder().decode(RemoteMatchesPayload.self, from: data) {
                saveCachedRemote(data)
                return decoded
            }
        } catch {
            // Fall back to cache / App Group
        }
        return nil
    }

    func placeholder(in context: Context) -> NextMatchEntry {
        NextMatchEntry(
            date: Date(),
            activeTeamKey: "galatasaray",
            activeTeamName: "Galatasaray",
            matches: [],
            recentResults: []
        )
    }

    func snapshot(for configuration: SelectTeamIntent, in context: Context) async -> NextMatchEntry {
        let appPayload = loadAppGroupPayload()
        let cached = loadCachedRemote()
        return buildEntry(intent: configuration, appPayload: appPayload, remote: cached)
    }

    func timeline(for configuration: SelectTeamIntent, in context: Context) async -> Timeline<NextMatchEntry> {
        let appPayload = loadAppGroupPayload()
        let remote = await fetchRemoteFixtures() ?? loadCachedRemote()
        let entry = buildEntry(intent: configuration, appPayload: appPayload, remote: remote)
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
        return Timeline(entries: [entry], policy: .after(nextRefresh))
    }
}

@main
struct MatchDialWidgetBundle: WidgetBundle {
    var body: some Widget {
        NextMatchWidget()
    }
}

// Widget presentation tokens mirror the React Native design system.
private enum WidgetDesign {
    static let padding: CGFloat = 14
    static let gap: CGFloat = 8
    static let radius: CGFloat = 12
    static let darkCanvas = Color(red: 16/255, green: 21/255, blue: 23/255)
    static let darkSurface = Color(red: 25/255, green: 32/255, blue: 35/255)
    static let lightCanvas = Color(red: 245/255, green: 246/255, blue: 248/255)
    static let lightSurface = Color.white
}

struct NextMatchWidgetView: View {
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var colorScheme
    let entry: NextMatchEntry

    private var palette: TeamPalette { paletteForTeamKey(entry.activeTeamKey) }
    private var canvas: Color { colorScheme == .dark ? WidgetDesign.darkCanvas : WidgetDesign.lightCanvas }
    private var surface: Color { colorScheme == .dark ? WidgetDesign.darkSurface : WidgetDesign.lightSurface }
    private var muted: Color { colorScheme == .dark ? Color(red: 164/255, green: 178/255, blue: 180/255) : Color(red: 85/255, green: 99/255, blue: 106/255) }

    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                if let m = entry.matches.first {
                    Text(m.leagueName).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    Text("\(m.homeShort) – \(m.awayShort) · \(matchValue(m))").font(.caption.bold()).lineLimit(1)
                    Text("\(m.shortDateTR) · \(m.shortChannel)").font(.caption2).lineLimit(1)
                } else {
                    Text("MatchDial").font(.headline)
                }
            }
            .containerBackground(for: .widget) { Color.clear }
        case .accessoryInline:
            if let m = entry.matches.first {
                Text("\(m.homeShort)–\(m.awayShort) \(matchValue(m)) · \(m.shortChannel)")
            } else { Text("MatchDial") }
        case .systemSmall:
            smallView
        case .systemMedium:
            mediumView
        default:
            largeView
        }
    }

    private var brand: some View {
        HStack(spacing: 5) {
            RoundedRectangle(cornerRadius: 2).fill(palette.accentBg).frame(width: 8, height: 8)
            Text("MatchDial").font(.system(size: 10, weight: .semibold)).foregroundStyle(muted)
        }
    }

    private func matchValue(_ m: WidgetMatch) -> String {
        if let home = m.homeScore, let away = m.awayScore, m.status == "live" || m.status == "finished" {
            return "\(home) – \(away)"
        }
        return m.timeTR
    }

    private func mark(_ name: String, _ short: String) -> some View {
        let team = paletteForTeamKey(name)
        return Text(short)
            .font(.system(size: 10, weight: .bold))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .foregroundStyle(team.accentBg)
            .frame(width: 26, height: 24)
            .background(team.darkBg, in: RoundedRectangle(cornerRadius: 8))
    }

    private func teamLine(_ name: String, _ short: String) -> some View {
        HStack(spacing: 6) {
            mark(name, short)
            Text(name).font(.system(size: 12, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.75)
        }
    }

    private func summary(_ m: WidgetMatch) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(m.leagueName).font(.system(size: 10, weight: .medium)).foregroundStyle(muted).lineLimit(1)
            teamLine(m.homeName, m.homeShort)
            teamLine(m.awayName, m.awayShort)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(matchValue(m)).font(.system(size: 23, weight: .bold)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
                Spacer(minLength: 0)
                Text(m.shortDateTR).font(.system(size: 10, weight: .medium)).foregroundStyle(muted).lineLimit(1)
            }
            Text(m.shortChannel).font(.system(size: 11, weight: .semibold)).lineLimit(1)
        }
    }

    private var smallView: some View {
        VStack(alignment: .leading, spacing: 3) {
            brand
            if let m = entry.matches.first { summary(m) }
            Spacer(minLength: 0)
        }
        .padding(11)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .containerBackground(for: .widget) { canvas }
    }

    private func fixtureRow(_ m: WidgetMatch) -> some View {
        let info = m.opponentAndVenue(forTeamKey: entry.activeTeamKey)
        return HStack(spacing: WidgetDesign.gap) {
            VStack(alignment: .leading, spacing: 3) {
                Text(info.opponent).font(.system(size: 12, weight: .semibold)).lineLimit(1)
                Text(m.shortChannel).font(.system(size: 10)).foregroundStyle(muted).lineLimit(1)
            }
            Spacer(minLength: 2)
            VStack(alignment: .trailing, spacing: 3) {
                Text(matchValue(m)).font(.system(size: 12, weight: .semibold)).monospacedDigit()
                Text(m.shortDateTR).font(.system(size: 10)).foregroundStyle(muted).lineLimit(1)
            }
        }
    }

    private var mediumView: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 3) {
                brand
                if let m = entry.matches.first { summary(m) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if entry.matches.count > 1 {
                Rectangle().fill(muted.opacity(0.22)).frame(width: 1)
                VStack(alignment: .leading, spacing: 11) {
                    ForEach(Array(entry.matches.dropFirst().prefix(2))) { item in
                        fixtureRow(item)
                    }
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 5)
            }
        }
        .padding(11)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .containerBackground(for: .widget) { canvas }
    }

    private var largeView: some View {
        VStack(alignment: .leading, spacing: 10) {
            brand
            if let m = entry.matches.first {
                HStack(alignment: .center, spacing: 8) {
                    VStack(alignment: .leading, spacing: 5) {
                        Text(m.leagueName).font(.system(size: 11)).foregroundStyle(muted).lineLimit(1)
                        teamLine(m.homeName, m.homeShort)
                        teamLine(m.awayName, m.awayShort)
                    }
                    Spacer(minLength: 0)
                    VStack(alignment: .trailing, spacing: 4) {
                        Text(matchValue(m)).font(.system(size: 27, weight: .bold)).monospacedDigit().minimumScaleFactor(0.75).lineLimit(1)
                        Text(m.shortDateTR).font(.system(size: 11)).foregroundStyle(muted)
                        Text(m.shortChannel).font(.system(size: 12, weight: .semibold)).lineLimit(1)
                        if m.status == "live" { Text(m.countdownTR).font(.caption2).foregroundStyle(muted) }
                        else if let date = m.kickoffDate, date > Date() { Text(date, style: .relative).font(.caption2).foregroundStyle(muted) }
                    }
                }
                .padding(10)
                .background(surface, in: RoundedRectangle(cornerRadius: WidgetDesign.radius))
            }
            if !entry.recentResults.isEmpty {
                HStack(spacing: 5) {
                    ForEach(entry.recentResults.prefix(5)) { result in
                        Text("\(result.teamScore)–\(result.opponentScore)")
                            .font(.system(size: 11, weight: .semibold))
                            .monospacedDigit()
                            .foregroundStyle(result.result == "W" ? palette.accentText : Color.primary)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 5)
                            .background(result.result == "W" ? palette.accentBg : surface, in: RoundedRectangle(cornerRadius: 6))
                    }
                }
            }
            ForEach(Array(entry.matches.dropFirst().prefix(3))) { item in
                fixtureRow(item)
                Rectangle().fill(muted.opacity(0.15)).frame(height: 1)
            }
            Spacer(minLength: 0)
        }
        .padding(WidgetDesign.padding)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .containerBackground(for: .widget) { canvas }
    }
}

struct NextMatchWidget: Widget {
    let kind: String = "MatchDialNextMatch"

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: kind, intent: SelectTeamIntent.self, provider: NextMatchProvider()) { entry in
            NextMatchWidgetView(entry: entry)
        }
        .configurationDisplayName("MatchDial")
        .contentMarginsDisabled()
        .description("Seçtiğin takımın sonraki maçını, son form durumunu, fikstürünü ve yayın kanalını gösterir.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge, .accessoryRectangular, .accessoryInline])
    }
}
