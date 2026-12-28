import Foundation

enum Sport: String, Codable, CaseIterable, Identifiable {
    case football
    case basketball
    case volleyball
    case motorsport
    case tennis

    var id: String { rawValue }

    var symbolName: String {
        switch self {
        case .football: return "soccerball"
        case .basketball: return "basketball.fill"
        case .volleyball: return "volleyball.fill"
        case .motorsport: return "flag.checkered"
        case .tennis: return "tennisball.fill"
        }
    }
}


enum League: String, Codable, CaseIterable, Identifiable {
    case superLig = "super_lig"
    case championsLeague = "champions_league"
    case europaLeague = "europa_league"
    case conferenceLeague = "conference_league"
    case turkishCup = "turkish_cup"

    var id: String { rawValue }

    func localizedName(language: AppLanguage = AppLanguage.current) -> String {
        switch self {
        case .superLig: return L10n.tr("league_super_lig", language: language)
        case .championsLeague: return L10n.tr("league_champions_league", language: language)
        case .europaLeague: return L10n.tr("league_europa_league", language: language)
        case .conferenceLeague: return L10n.tr("league_conference_league", language: language)
        case .turkishCup: return L10n.tr("league_turkish_cup", language: language)
        }
    }

    var shortName: String {
        switch self {
        case .superLig: return "Süper Lig"
        case .championsLeague: return "UCL"
        case .europaLeague: return "UEL"
        case .conferenceLeague: return "UECL"
        case .turkishCup: return "ZTK"
        }
    }

    var symbolName: String {
        switch self {
        case .superLig: return "trophy.fill"
        case .championsLeague: return "star.circle.fill"
        case .europaLeague: return "globe.europe.africa.fill"
        case .conferenceLeague: return "shield.checkered"
        case .turkishCup: return "medal.fill"
        }
    }
}

struct TeamInfo: Codable, Hashable, Identifiable {
    let id: String
    let name: String
    let shortName: String
    let country: String
}

struct MatchItem: Codable, Hashable, Identifiable {
    let id: String
    let league: League
    let matchday: String?
    let homeTeam: TeamInfo
    let awayTeam: TeamInfo
    let kickoffUTC: Date
    let channel: String
    let isFreeToAir: Bool?
    let stadium: String?
    let status: String?
    let sport: Sport?

    var resolvedSport: Sport { sport ?? .football }

    var title: String {
        "\(homeTeam.name) - \(awayTeam.name)"
    }

    var compactTitle: String {
        "\(homeTeam.shortName) - \(awayTeam.shortName)"
    }

    func involves(favoriteIDs: Set<String>) -> Bool {
        favoriteIDs.contains(homeTeam.id) || favoriteIDs.contains(awayTeam.id)
    }

    func kickoffText(language: AppLanguage = AppLanguage.current) -> String {
        DateFormatting.dayMonthTime(language: language).string(from: kickoffUTC)
    }

    func shortKickoffText(language: AppLanguage = AppLanguage.current) -> String {
        DateFormatting.shortDayTime(language: language).string(from: kickoffUTC)
    }

    func kickoffTimeOnly(language: AppLanguage = AppLanguage.current) -> String {
        DateFormatting.timeOnly(language: language).string(from: kickoffUTC)
    }

    func kickoffDayHeader(language: AppLanguage = AppLanguage.current) -> String {
        DateFormatting.dayHeader(for: kickoffUTC, language: language)
    }

    func countdownText(language: AppLanguage = AppLanguage.current) -> String {
        DateFormatting.countdown(to: kickoffUTC, language: language)
    }
}

struct MatchesPayload: Codable {
    let updatedAt: Date
    let season: String
    let sourceNote: String?
    let matches: [MatchItem]
}

enum DateFormatting {
    static let istanbulTimeZone = TimeZone(identifier: "Europe/Istanbul") ?? .current

    static let iso8601WithFractional: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    static let iso8601Standard: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    static func dayMonthTime(language: AppLanguage) -> DateFormatter {
        let f = DateFormatter()
        f.locale = language.locale
        f.timeZone = istanbulTimeZone
        f.dateFormat = "d MMM EEE • HH:mm"
        return f
    }

    static func shortDayTime(language: AppLanguage) -> DateFormatter {
        let f = DateFormatter()
        f.locale = language.locale
        f.timeZone = istanbulTimeZone
        f.dateFormat = "d MMM HH:mm"
        return f
    }

    static func timeOnly(language: AppLanguage) -> DateFormatter {
        let f = DateFormatter()
        f.locale = language.locale
        f.timeZone = istanbulTimeZone
        f.dateFormat = "HH:mm"
        return f
    }

    static func fullDayHeader(language: AppLanguage) -> DateFormatter {
        let f = DateFormatter()
        f.locale = language.locale
        f.timeZone = istanbulTimeZone
        f.dateFormat = "d MMMM EEEE"
        return f
    }

    static func lastSync(language: AppLanguage) -> DateFormatter {
        let f = DateFormatter()
        f.locale = language.locale
        f.timeZone = istanbulTimeZone
        f.dateFormat = "d MMM HH:mm"
        return f
    }

    static func dayHeader(for date: Date, relativeTo now: Date = Date(), language: AppLanguage) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = istanbulTimeZone
        if calendar.isDate(date, inSameDayAs: now) {
            return L10n.tr("today", language: language)
        }
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now),
           calendar.isDate(date, inSameDayAs: tomorrow) {
            return L10n.tr("tomorrow", language: language)
        }
        return fullDayHeader(language: language).string(from: date)
    }

    static func countdown(to date: Date, from now: Date = Date(), language: AppLanguage) -> String {
        let diff = Int(date.timeIntervalSince(now))
        if diff <= -6300 {
            return L10n.tr("status_finished", language: language)
        }
        if diff <= 0 {
            return L10n.tr("status_live", language: language)
        }
        let days = diff / 86_400
        let hours = (diff % 86_400) / 3_600
        let minutes = (diff % 3_600) / 60
        if days > 0 {
            return L10n.format("countdown_days", language: language, days, hours)
        }
        if hours > 0 {
            return L10n.format("countdown_hours", language: language, hours, minutes)
        }
        return L10n.format("countdown_mins", language: language, max(1, minutes))
    }

    static func makeDecoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let string = try container.decode(String.self)
            if let date = iso8601WithFractional.date(from: string) { return date }
            if let date = iso8601Standard.date(from: string) { return date }
            throw DecodingError.dataCorruptedError(
                in: container,
                debugDescription: "Invalid date: \(string)"
            )
        }
        return decoder
    }

    static func makeEncoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        return encoder
    }
}

enum SampleData {
    static let payload: MatchesPayload = {
        let now = Date()
        func hours(_ h: Double) -> Date { now.addingTimeInterval(h * 3600) }
        return MatchesPayload(
            updatedAt: now,
            season: "2026-2027",
            sourceNote: "Seed data — updated automatically via GitHub Actions",
            matches: [
                MatchItem(
                    id: "sample-sl-1",
                    league: .superLig,
                    matchday: "18",
                    homeTeam: TeamInfo(id: "galatasaray", name: "Galatasaray", shortName: "GS", country: "TR"),
                    awayTeam: TeamInfo(id: "fenerbahce", name: "Fenerbahçe", shortName: "FB", country: "TR"),
                    kickoffUTC: hours(6),
                    channel: "beIN Sports 1",
                    isFreeToAir: false,
                    stadium: "RAMS Park",
                    status: "scheduled",
                    sport: .football
                ),
                MatchItem(
                    id: "sample-sl-2",
                    league: .superLig,
                    matchday: "18",
                    homeTeam: TeamInfo(id: "besiktas", name: "Beşiktaş", shortName: "BJK", country: "TR"),
                    awayTeam: TeamInfo(id: "trabzonspor", name: "Trabzonspor", shortName: "TS", country: "TR"),
                    kickoffUTC: hours(28),
                    channel: "beIN Sports 1",
                    isFreeToAir: false,
                    stadium: "Tüpraş Stadyumu",
                    status: "scheduled",
                    sport: .football
                ),
                MatchItem(
                    id: "sample-ucl-1",
                    league: .championsLeague,
                    matchday: "MD 7",
                    homeTeam: TeamInfo(id: "galatasaray", name: "Galatasaray", shortName: "GS", country: "TR"),
                    awayTeam: TeamInfo(id: "real-madrid", name: "Real Madrid", shortName: "RMA", country: "ES"),
                    kickoffUTC: hours(76),
                    channel: "TRT 1",
                    isFreeToAir: true,
                    stadium: "RAMS Park",
                    status: "scheduled",
                    sport: .football
                ),
                MatchItem(
                    id: "sample-uel-1",
                    league: .europaLeague,
                    matchday: "MD 7",
                    homeTeam: TeamInfo(id: "fenerbahce", name: "Fenerbahçe", shortName: "FB", country: "TR"),
                    awayTeam: TeamInfo(id: "roma", name: "AS Roma", shortName: "ROM", country: "IT"),
                    kickoffUTC: hours(100),
                    channel: "tabii spor",
                    isFreeToAir: false,
                    stadium: "Ülker Stadyumu",
                    status: "scheduled",
                    sport: .football
                )
            ]
        )
    }()
}
