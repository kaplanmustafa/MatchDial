import AppIntents
import SwiftUI
import WidgetKit

private let appGroupID = "group.com.kaplanmustafa.matchdial"
private let storageKey = "widget_payload_v1"
private let selectedTeamKey = "widget_selected_team_v1"
private let cachedRemoteKey = "widget_remote_cache_v2"
private let fixtureOffsetKey = "widget_fixture_offset_v1"
private let remoteMatchesURLString = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json"

struct PrevFixturePageIntent: AppIntent {
    static var title: LocalizedStringResource = "Önceki Fikstür"
    static var description = IntentDescription("Fikstür listesinde bir önceki maça gider.")

    func perform() async throws -> some IntentResult {
        let defaults = UserDefaults(suiteName: appGroupID) ?? UserDefaults.standard
        let current = defaults.integer(forKey: fixtureOffsetKey)
        defaults.set(max(0, current - 1), forKey: fixtureOffsetKey)
        WidgetCenter.shared.reloadTimelines(ofKind: "MatchDialNextMatch")
        return .result()
    }
}

struct NextFixturePageIntent: AppIntent {
    static var title: LocalizedStringResource = "Sonraki Fikstür"
    static var description = IntentDescription("Fikstür listesinde bir sonraki maça gider.")

    func perform() async throws -> some IntentResult {
        let defaults = UserDefaults(suiteName: appGroupID) ?? UserDefaults.standard
        let current = defaults.integer(forKey: fixtureOffsetKey)
        defaults.set(min(12, current + 1), forKey: fixtureOffsetKey)
        WidgetCenter.shared.reloadTimelines(ofKind: "MatchDialNextMatch")
        return .result()
    }
}

struct RefreshWidgetIntent: AppIntent {
    static var title: LocalizedStringResource = "Fikstürü Yenile"
    static var description = IntentDescription("Maç, skor ve kanal verilerini yeniden çeker.")

    func perform() async throws -> some IntentResult {
        WidgetCenter.shared.reloadTimelines(ofKind: "MatchDialNextMatch")
        return .result()
    }
}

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

struct TeamStandingItem: Codable {
    let teamId: String
    let name: String
    let rank: Int
    let played: Int
    let wins: Int
    let draws: Int
    let losses: Int
    let points: Int
    let goalsFor: Int?
    let goalsAgainst: Int?
    let goalDiff: Int?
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
    var scoreUpdatedAt: String? = nil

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
            let formatter = ISO8601DateFormatter()
            guard let raw = scoreUpdatedAt, let observed = formatter.date(from: raw),
                  observed.timeIntervalSinceNow <= 60, observed.timeIntervalSinceNow >= -1200 else {
                return "Skor güncellenemedi"
            }
            let sc = (homeScore != nil && awayScore != nil) ? " \(homeScore!)-\(awayScore!)" : ""
            return displayClock.map { "CANLI \($0)\(sc)" } ?? "CANLI\(sc)"
        }
        if status == "finished", let h = homeScore, let a = awayScore {
            return "MS \(h)-\(a)"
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
    let standings: [String: TeamStandingItem]?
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
    let scoreUpdatedAt: String?
}

private struct RemoteMatchesPayload: Codable {
    let updatedAt: String?
    let season: String?
    let matches: [RemoteMatchItem]
    let recentResults: [String: [TeamRecentResultItem]]?
    let standings: [String: TeamStandingItem]?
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
    let now = Date()
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime]

    let sorted = remote.matches.sorted { $0.kickoffUTC < $1.kickoffUTC }
    let upcoming = sorted.filter {
        guard let d = iso.date(from: $0.kickoffUTC), $0.status != "finished" else { return false }
        return d >= now.addingTimeInterval(($0.status == "live" ? -4 : -2) * 3600)
    }
    let source = upcoming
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
            displayClock: m.displayClock,
            scoreUpdatedAt: m.scoreUpdatedAt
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
    let standing: TeamStandingItem?
    let fixtureOffset: Int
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
            return matched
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

    private func resolveStanding(
        teamKey: String,
        allStandings: [String: TeamStandingItem]
    ) -> TeamStandingItem? {
        let normKey = normalizeTR(teamKey)
        guard !normKey.isEmpty, normKey != "all" else { return nil }
        if let exact = allStandings[teamKey] { return exact }
        if let exactNorm = allStandings[normKey] { return exactNorm }
        for (k, v) in allStandings where normalizeTR(k).contains(normKey) || normKey.contains(normalizeTR(k)) {
            return v
        }
        return nil
    }

    private func loadFixtureOffset(maxOffset: Int) -> Int {
        let defaults = UserDefaults(suiteName: appGroupID) ?? UserDefaults.standard
        let raw = defaults.integer(forKey: fixtureOffsetKey)
        let clamped = max(0, min(raw, max(0, maxOffset)))
        if clamped != raw {
            defaults.set(clamped, forKey: fixtureOffsetKey)
        }
        return clamped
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
        var allStandings: [String: TeamStandingItem] = [:]

        if let r = remote {
            let (converted, rr) = convertRemoteToWidget(r, favorites: favs)
            pool = converted
            allRecent = rr
            allStandings = r.standings ?? [:]
        } else if let p = appPayload, !p.matches.isEmpty {
            pool = p.matches.filter { item in
                guard let kickoff = item.kickoffDate, item.status != "finished" else { return false }
                return kickoff >= Date().addingTimeInterval((item.status == "live" ? -4 : -2) * 3600)
            }
            allRecent = p.recentResults ?? [:]
            allStandings = p.standings ?? [:]
        }

        if allRecent.isEmpty, let rr = appPayload?.recentResults {
            allRecent = rr
        }
        if allStandings.isEmpty, let st = appPayload?.standings {
            allStandings = st
        }

        let ordered = filterForTeam(pool, teamKey: teamKey, favorites: favs)
        let recent = resolveRecentResults(teamKey: teamKey, allResults: allRecent)
        let standing = resolveStanding(teamKey: teamKey, allStandings: allStandings)
        let maxOffset = max(0, ordered.count - 2)
        let offset = loadFixtureOffset(maxOffset: maxOffset)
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
            recentResults: Array(recent.suffix(5)),
            standing: standing,
            fixtureOffset: offset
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
            recentResults: [],
            standing: nil,
            fixtureOffset: 0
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
        MinimalMatchWidget()
        CountdownMatchWidget()
        FixturesMatchWidget()
        MatchDialLiveWidget()
    }
}

struct NextMatchWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: NextMatchEntry

    private var palette: TeamPalette {
        if entry.activeTeamKey != "all" {
            return paletteForTeamKey(entry.activeTeamKey)
        }
        if let first = entry.matches.first {
            return paletteForTeamKey(first.homeName + " " + first.awayName)
        }
        return paletteForTeamKey("default")
    }

    var body: some View {
        switch family {
        case .accessoryRectangular:
            accessoryRectangularView
        case .accessoryInline:
            accessoryInlineView
        case .systemSmall:
            smallView(palette: palette)
        case .systemMedium:
            mediumView(palette: palette)
        case .systemLarge, .systemExtraLarge:
            largeView(palette: palette)
        default:
            mediumView(palette: palette)
        }
    }

    private var accessoryInlineView: some View {
        if let m = entry.matches.first {
            Text("\(m.homeShort)-\(m.awayShort) \(m.timeTR) • \(m.shortChannel)")
        } else {
            Text("MatchDial")
        }
    }

    private var accessoryRectangularView: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let m = entry.matches.first {
                Text(m.leagueName)
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                Text("\(m.homeName) - \(m.awayName)")
                    .font(.caption.bold())
                    .lineLimit(1)
                Text("\(m.shortDateTR) \(m.timeTR) • \(m.shortChannel)")
                    .font(.caption2)
                    .lineLimit(1)
            } else {
                Text("MatchDial")
                    .font(.headline)
                Text("Güncel maç yok")
                    .font(.caption2)
            }
        }
        .containerBackground(for: .widget) { Color.clear }
    }

    // Small: Two-tone horizontal split matching the same theme
    private func smallView(palette: TeamPalette) -> some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 3) {
                if let m = entry.matches.first {
                    Text(m.leagueName)
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(palette.accentMuted)
                        .lineLimit(1)
                    Text(m.homeName)
                        .font(.system(size: 14, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                        .lineLimit(1)
                    Text(m.awayName)
                        .font(.system(size: 14, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                        .lineLimit(1)
                    Spacer(minLength: 0)
                    HStack(alignment: .firstTextBaseline) {
                        Text(m.shortDateTR)
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(palette.accentMuted)
                        Spacer()
                        Text(m.timeTR)
                            .font(.system(size: 20, weight: .heavy, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(palette.accentText)
                    }
                } else {
                    Text("MatchDial")
                        .font(.system(size: 14, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                    Spacer()
                }
            }
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(palette.accentBg)

            VStack(alignment: .leading, spacing: 2) {
                if let m = entry.matches.first {
                    Text(m.shortChannel)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(palette.darkText)
                        .lineLimit(1)
                    Text(m.countdownTR)
                        .font(.system(size: 10, weight: .medium))
                        .foregroundStyle(palette.darkMuted)
                } else {
                    Text("Veri bekleniyor")
                        .font(.system(size: 10))
                        .foregroundStyle(palette.darkMuted)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 9)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(palette.darkBg)
        }
        .containerBackground(for: .widget) { palette.darkBg }
    }

    // Medium (matches IMG_4110): Left dark upcoming list, Right accent next match
    private func mediumView(palette: TeamPalette) -> some View {
        HStack(spacing: 0) {
            // Left panel: Dark fixture preview
            VStack(alignment: .leading, spacing: 0) {
                let futureAll = Array(entry.matches.dropFirst())
                let startIdx = min(entry.fixtureOffset, max(0, futureAll.count - 1))
                let upcoming = Array(futureAll.dropFirst(startIdx).prefix(2))
                if upcoming.isEmpty {
                    Text("Yaklaşan maçlar\ngüncelleniyor")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(palette.darkMuted)
                } else {
                    VStack(alignment: .leading, spacing: 11) {
                        ForEach(upcoming) { item in
                            let info = item.opponentAndVenue(forTeamKey: entry.activeTeamKey)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(info.opponent)
                                    .font(.system(size: 13.5, weight: .bold))
                                    .foregroundStyle(palette.darkText)
                                    .lineLimit(1)
                                Text("\(item.shortDateTR) \(item.timeTR)")
                                    .font(.system(size: 11, weight: .medium))
                                    .monospacedDigit()
                                    .foregroundStyle(palette.darkMuted)
                                    .lineLimit(1)
                            }
                        }
                    }
                }
                Spacer(minLength: 4)
                HStack(spacing: 14) {
                    Spacer()
                    Button(intent: PrevFixturePageIntent()) {
                        Image(systemName: "chevron.left")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(palette.darkMuted.opacity(entry.fixtureOffset > 0 ? 0.9 : 0.4))
                            .padding(4)
                    }
                    .buttonStyle(.plain)
                    Button(intent: NextFixturePageIntent()) {
                        Image(systemName: "chevron.right")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(palette.darkMuted.opacity(entry.fixtureOffset + 2 < max(0, entry.matches.count - 1) ? 0.9 : 0.4))
                            .padding(4)
                    }
                    .buttonStyle(.plain)
                    Spacer()
                }
            }
            .padding(14)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(palette.darkBg)

            // Right panel: Bright accent next match hero
            VStack(alignment: .leading, spacing: 2) {
                if let m = entry.matches.first {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text(m.leagueName)
                                .font(.system(size: 10.5, weight: .semibold))
                                .foregroundStyle(palette.accentMuted)
                                .lineLimit(1)
                            Text(m.shortChannel)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(palette.accentText)
                                .lineLimit(1)
                        }
                        Spacer(minLength: 4)
                        Button(intent: RefreshWidgetIntent()) {
                            Image(systemName: "arrow.clockwise")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(palette.accentText.opacity(0.75))
                                .padding(3)
                        }
                        .buttonStyle(.plain)
                    }

                    Spacer(minLength: 4)

                    Text(m.homeName)
                        .font(.system(size: 15.5, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                        .lineLimit(1)
                    Text(m.awayName)
                        .font(.system(size: 15.5, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                        .lineLimit(1)

                    Spacer(minLength: 4)

                    Text(m.shortDateTR)
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(palette.accentMuted)
                    Text(m.timeTR)
                        .font(.system(size: 27, weight: .heavy, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(palette.accentText)
                } else {
                    Text("MatchDial")
                        .font(.system(size: 16, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                    Text("Fikstür yükleniyor")
                        .font(.system(size: 12))
                        .foregroundStyle(palette.accentMuted)
                }
            }
            .padding(14)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(palette.accentBg)
        }
        .containerBackground(for: .widget) { palette.darkBg }
    }

    // Large (matches IMG_4111 & IMG_4112): Top accent next-match card + Bottom dark form & fixture list
    private func largeView(palette: TeamPalette) -> some View {
        VStack(spacing: 0) {
            // Top Accent Header (~32% height)
            VStack(alignment: .leading, spacing: 0) {
                if let m = entry.matches.first {
                    HStack(alignment: .top, spacing: 10) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(m.leagueName)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(palette.accentMuted)
                                .lineLimit(1)
                            Text(m.homeName)
                                .font(.system(size: 19, weight: .heavy))
                                .foregroundStyle(palette.accentText)
                                .lineLimit(1)
                            Text(m.awayName)
                                .font(.system(size: 19, weight: .heavy))
                                .foregroundStyle(palette.accentText)
                                .lineLimit(1)
                        }
                        Spacer(minLength: 6)
                        VStack(alignment: .trailing, spacing: 1) {
                            Text(m.shortChannel)
                                .font(.system(size: 12, weight: .bold))
                                .foregroundStyle(palette.accentText)
                                .lineLimit(1)
                            Text(m.shortDateTR)
                                .font(.system(size: 11.5, weight: .semibold))
                                .foregroundStyle(palette.accentMuted)
                            Text(m.timeTR)
                                .font(.system(size: 29, weight: .heavy, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(palette.accentText)
                        }
                    }

                    Spacer(minLength: 6)

                    HStack(spacing: 8) {
                        Text(m.countdownTR)
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(palette.accentText.opacity(0.9))
                        if let st = entry.standing, st.rank > 0 {
                            Spacer(minLength: 4)
                            Text("Ligde \(st.rank). • \(st.points)p")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(palette.accentMuted)
                                .lineLimit(1)
                        }
                    }
                } else {
                    Text("MatchDial")
                        .font(.system(size: 20, weight: .heavy))
                        .foregroundStyle(palette.accentText)
                    Text("Uygulamadan takım seç veya yenile")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(palette.accentMuted)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            .frame(maxWidth: .infinity, alignment: .topLeading)
            .frame(height: 112)
            .background(palette.accentBg)

            // Bottom Dark Body: Optional Son 5 maç bar (IMG_4112) + Fikstür list (IMG_4111)
            VStack(alignment: .leading, spacing: 10) {
                if !entry.recentResults.isEmpty {
                    let wins = entry.recentResults.filter { $0.result == "W" }.count
                    let draws = entry.recentResults.filter { $0.result == "D" }.count
                    let losses = entry.recentResults.filter { $0.result == "L" }.count
                    let total = max(1, entry.recentResults.count)

                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 6) {
                            Text("Son \(entry.recentResults.count) maç")
                                .font(.system(size: 11.5, weight: .medium))
                                .foregroundStyle(palette.darkMuted)
                            Spacer(minLength: 4)
                            ForEach(entry.recentResults) { r in
                                let isWin = r.result == "W"
                                Text("\(r.teamScore)–\(r.opponentScore)")
                                    .font(.system(size: 11, weight: .bold))
                                    .monospacedDigit()
                                    .foregroundStyle(isWin ? palette.accentText : palette.darkText)
                                    .padding(.horizontal, 7)
                                    .padding(.vertical, 3)
                                    .background(isWin ? palette.accentBg : Color.clear)
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 6, style: .continuous)
                                            .stroke(isWin ? palette.accentBg : palette.darkText.opacity(0.65), lineWidth: 1.1)
                                    )
                                    .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
                            }
                        }

                        Text("\(wins) galibiyet, \(draws) beraberlik, \(losses) mağlubiyet")
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundStyle(palette.darkMuted)

                        GeometryReader { geo in
                            let wRatio = CGFloat(wins) / CGFloat(total)
                            let dRatio = CGFloat(draws) / CGFloat(total)
                            HStack(spacing: 2) {
                                if wins > 0 {
                                    RoundedRectangle(cornerRadius: 2)
                                        .fill(palette.accentBg)
                                        .frame(width: max(6, geo.size.width * wRatio - 2))
                                }
                                if draws > 0 {
                                    RoundedRectangle(cornerRadius: 2)
                                        .fill(palette.darkText.opacity(0.45))
                                        .frame(width: max(6, geo.size.width * dRatio - 2))
                                }
                                RoundedRectangle(cornerRadius: 2)
                                    .fill(palette.darkText.opacity(0.18))
                                    .frame(maxWidth: .infinity)
                            }
                        }
                        .frame(height: 5)
                    }
                }

                // Fikstür Header
                HStack {
                    Text("Fikstür")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundStyle(palette.darkText)
                    Spacer()
                    HStack(spacing: 10) {
                        Button(intent: PrevFixturePageIntent()) {
                            Image(systemName: "chevron.left")
                                .font(.system(size: 11.5, weight: .semibold))
                                .foregroundStyle(palette.darkMuted.opacity(entry.fixtureOffset > 0 ? 0.9 : 0.4))
                                .padding(4)
                        }
                        .buttonStyle(.plain)
                        Button(intent: NextFixturePageIntent()) {
                            Image(systemName: "chevron.right")
                                .font(.system(size: 11.5, weight: .semibold))
                                .foregroundStyle(palette.darkMuted.opacity(entry.fixtureOffset + (entry.recentResults.isEmpty ? 5 : 4) < max(0, entry.matches.count - 1) ? 0.9 : 0.4))
                                .padding(4)
                        }
                        .buttonStyle(.plain)
                        Button(intent: RefreshWidgetIntent()) {
                            Image(systemName: "arrow.clockwise")
                                .font(.system(size: 11.5, weight: .semibold))
                                .foregroundStyle(palette.darkMuted.opacity(0.85))
                                .padding(4)
                        }
                        .buttonStyle(.plain)
                    }
                }

                let rowLimit = entry.recentResults.isEmpty ? 5 : 4
                let futureAll = Array(entry.matches.dropFirst())
                let startIdx = min(entry.fixtureOffset, max(0, futureAll.count - 1))
                let upcoming = Array(futureAll.dropFirst(startIdx).prefix(rowLimit))
                if upcoming.isEmpty {
                    Text("Başka yaklaşan maç bulunamadı.")
                        .font(.system(size: 12))
                        .foregroundStyle(palette.darkMuted)
                } else {
                    VStack(spacing: entry.recentResults.isEmpty ? 11 : 8) {
                        ForEach(upcoming) { item in
                            let info = item.opponentAndVenue(forTeamKey: entry.activeTeamKey)
                            let metaParts = [item.leagueName, info.venue, item.shortChannel]
                                .filter { !$0.isEmpty }
                                .joined(separator: ", ")
                            HStack(alignment: .center, spacing: 8) {
                                VStack(alignment: .leading, spacing: 1.5) {
                                    Text(info.opponent)
                                        .font(.system(size: 13.5, weight: .bold))
                                        .foregroundStyle(palette.darkText)
                                        .lineLimit(1)
                                    Text(metaParts)
                                        .font(.system(size: 11, weight: .medium))
                                        .foregroundStyle(palette.darkMuted)
                                        .lineLimit(1)
                                }
                                Spacer(minLength: 4)
                                VStack(alignment: .trailing, spacing: 1.5) {
                                    Text(item.shortDateTR)
                                        .font(.system(size: 11.5, weight: .bold))
                                        .foregroundStyle(palette.darkText)
                                        .lineLimit(1)
                                    Text(item.timeTR)
                                        .font(.system(size: 11.5, weight: .medium))
                                        .monospacedDigit()
                                        .foregroundStyle(palette.darkMuted)
                                }
                            }
                        }
                    }
                }

                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(palette.darkBg)
        }
        .containerBackground(for: .widget) { palette.darkBg }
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
