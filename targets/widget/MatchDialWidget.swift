import WidgetKit
import SwiftUI

private let appGroupID = "group.com.kaplanmustafa.matchdial"
private let widgetStorageKey = "widget_payload_v1"
private let remoteMatchesCacheKey = "remote_matches_cache_v1"
private let remoteMatchesURLString = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json"

struct TeamPalette {
    let accentBg: Color      // Üst / sağ parlak bant
    let accentInk: Color     // Parlak bant üzerindeki koyu metin
    let darkBg: Color        // Alt / sol koyu gövde
    let darkInk: Color       // Koyu gövde ana metin
    let darkMuted: Color     // Koyu gövde ikincil metin
    let divider: Color
}

private func teamPalette(for match: WidgetMatch?) -> TeamPalette {
    let hay = [
        match?.homeName ?? "",
        match?.awayName ?? "",
        match?.homeShort ?? "",
        match?.awayShort ?? "",
    ].joined(separator: " ").lowercased()

    // Galatasaray — Sarı & Bordo
    if hay.contains("galatasaray") || hay.contains(" gal ") || match?.homeShort == "GS" || match?.awayShort == "GS" || match?.homeShort == "GAL" || match?.awayShort == "GAL" {
        return TeamPalette(
            accentBg: Color(red: 0.99, green: 0.72, blue: 0.08),
            accentInk: Color(red: 0.30, green: 0.06, blue: 0.11),
            darkBg: Color(red: 0.34, green: 0.06, blue: 0.11),
            darkInk: .white,
            darkMuted: Color.white.opacity(0.72),
            divider: Color.white.opacity(0.14)
        )
    }
    // Fenerbahçe — Sarı & Lacivert
    if hay.contains("fenerbahce") || hay.contains("fenerbahçe") || match?.homeShort == "FB" || match?.awayShort == "FB" || match?.homeShort == "FEN" || match?.awayShort == "FEN" {
        return TeamPalette(
            accentBg: Color(red: 1.00, green: 0.87, blue: 0.06),
            accentInk: Color(red: 0.04, green: 0.12, blue: 0.30),
            darkBg: Color(red: 0.04, green: 0.12, blue: 0.30),
            darkInk: .white,
            darkMuted: Color.white.opacity(0.72),
            divider: Color.white.opacity(0.15)
        )
    }
    // Beşiktaş — Açık Gümüş/Beyaz & Siyah
    if hay.contains("besiktas") || hay.contains("beşiktaş") || match?.homeShort == "BJK" || match?.awayShort == "BJK" || match?.homeShort == "BES" || match?.awayShort == "BES" {
        return TeamPalette(
            accentBg: Color(red: 0.93, green: 0.94, blue: 0.96),
            accentInk: Color(red: 0.07, green: 0.08, blue: 0.10),
            darkBg: Color(red: 0.08, green: 0.09, blue: 0.11),
            darkInk: .white,
            darkMuted: Color.white.opacity(0.70),
            divider: Color.white.opacity(0.14)
        )
    }
    // Trabzonspor — Bordo & Mavi
    if hay.contains("trabzon") || match?.homeShort == "TS" || match?.awayShort == "TS" || match?.homeShort == "TRA" || match?.awayShort == "TRA" {
        return TeamPalette(
            accentBg: Color(red: 0.32, green: 0.72, blue: 0.92),
            accentInk: Color(red: 0.33, green: 0.05, blue: 0.13),
            darkBg: Color(red: 0.36, green: 0.06, blue: 0.14),
            darkInk: .white,
            darkMuted: Color.white.opacity(0.74),
            divider: Color.white.opacity(0.15)
        )
    }
    // Varsayılan MatchDial — Zümrüt & Koyu Antrasit
    return TeamPalette(
        accentBg: Color(red: 0.16, green: 0.78, blue: 0.52),
        accentInk: Color(red: 0.04, green: 0.14, blue: 0.10),
        darkBg: Color(red: 0.06, green: 0.10, blue: 0.13),
        darkInk: .white,
        darkMuted: Color.white.opacity(0.72),
        divider: Color.white.opacity(0.13)
    )
}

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
        return parseISODate(kickoffUTC)
    }

    var displayHome: String {
        (homeName?.isEmpty == false) ? homeName! : homeShort
    }

    var displayAway: String {
        (awayName?.isEmpty == false) ? awayName! : awayShort
    }

    var shortHome: String {
        homeShort.isEmpty ? String(displayHome.prefix(3)).uppercased() : homeShort
    }

    var shortAway: String {
        awayShort.isEmpty ? String(displayAway.prefix(3)).uppercased() : awayShort
    }

    var dateLabel: String {
        guard let d = kickoffDate else { return kickoffText }
        let f = DateFormatter()
        f.locale = Locale(identifier: "tr_TR")
        f.timeZone = TimeZone(identifier: "Europe/Istanbul") ?? TimeZone(secondsFromGMT: 3 * 3600)
        f.dateFormat = "d MMM EEE"
        return f.string(from: d)
    }

    var timeLabel: String {
        guard let d = kickoffDate else {
            let comps = kickoffText.split(separator: " ")
            return comps.last.map(String.init) ?? ""
        }
        let f = DateFormatter()
        f.locale = Locale(identifier: "tr_TR")
        f.timeZone = TimeZone(identifier: "Europe/Istanbul") ?? TimeZone(secondsFromGMT: 3 * 3600)
        f.dateFormat = "HH:mm"
        return f.string(from: d)
    }
}

struct WidgetSharedPayload: Codable {
    let updatedAt: String?
    let language: String?
    let favoriteIds: [String]?
    let matches: [WidgetMatch]
}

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

private func leagueDisplayName(_ league: String) -> String {
    switch league {
    case "super_lig":
        return "Süper Lig"
    case "champions_league":
        return "Şampiyonlar Ligi"
    case "europa_league":
        return "Avrupa Ligi"
    case "conference_league":
        return "Konferans Ligi"
    case "turkish_cup":
        return "Süper Kupa / ZTK"
    default:
        return "Maç"
    }
}

private func formatIstanbulText(_ isoString: String) -> String {
    guard let date = parseISODate(isoString) else { return isoString }
    let f = DateFormatter()
    f.locale = Locale(identifier: "tr_TR")
    f.timeZone = TimeZone(identifier: "Europe/Istanbul") ?? TimeZone(secondsFromGMT: 3 * 3600)
    f.dateFormat = "d MMM HH:mm"
    return f.string(from: date)
}

private func convertRemotePayload(_ remote: RemoteMatchesPayload, now: Date) -> [WidgetMatch] {
    let cutoff = now.addingTimeInterval(-110 * 60)
    let sorted = remote.matches.sorted { $0.kickoffUTC < $1.kickoffUTC }
    let upcoming = sorted.filter { item in
        guard let d = parseISODate(item.kickoffUTC) else { return true }
        return d >= cutoff
    }
    let source = upcoming.isEmpty ? sorted : upcoming
    return Array(source.prefix(10)).map { item in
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

private func countdownLabel(for match: WidgetMatch, now: Date) -> String? {
    guard let kickoff = match.kickoffDate else { return nil }
    let diff = Int(kickoff.timeIntervalSince(now))
    if diff <= -6300 { return nil }
    if diff <= 0 { return "Canlı" }
    let days = diff / 86400
    let hours = (diff % 86400) / 3600
    let mins = max(1, (diff % 3600) / 60)
    if days > 0 { return "\(days) gün kaldı" }
    if hours > 0 { return "\(hours) saat kaldı" }
    return "\(mins) dk kaldı"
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
            homeName: "Gaziantep FK",
            awayName: "Galatasaray",
            homeShort: "GFK",
            awayShort: "GS",
            league: "super_lig",
            leagueName: "Süper Lig",
            kickoffUTC: "2027-01-15T17:00:00Z",
            kickoffText: "15 Oca 20:00",
            channel: "beIN Sports 1",
            isFreeToAir: false,
            isFavorite: true
        ),
        WidgetMatch(
            id: "sample-2",
            homeName: "Galatasaray",
            awayName: "Feyenoord",
            homeShort: "GS",
            awayShort: "FEY",
            league: "champions_league",
            leagueName: "Şampiyonlar Ligi",
            kickoffUTC: "2027-01-19T17:45:00Z",
            kickoffText: "19 Oca 20:45",
            channel: "TRT 1",
            isFreeToAir: true,
            isFavorite: true
        ),
        WidgetMatch(
            id: "sample-3",
            homeName: "Çorum FK",
            awayName: "Galatasaray",
            homeShort: "COR",
            awayShort: "GS",
            league: "super_lig",
            leagueName: "Süper Lig",
            kickoffUTC: "2027-01-23T13:00:00Z",
            kickoffText: "23 Oca 16:00",
            channel: "beIN Sports 1",
            isFreeToAir: false,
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

struct NextMatchWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: NextMatchEntry

    var body: some View {
        let first = entry.matches.first
        let palette = teamPalette(for: first)

        switch family {
        case .systemLarge:
            largeView(palette: palette)
        case .systemMedium:
            mediumView(palette: palette)
        case .accessoryRectangular:
            rectangularView
        case .accessoryInline:
            inlineView
        default:
            smallView(palette: palette)
        }
    }

    // MARK: - Small Widget (İki renkli üst/alt kart)
    private func smallView(palette: TeamPalette) -> some View {
        VStack(spacing: 0) {
            if let first = entry.matches.first {
                VStack(alignment: .leading, spacing: 2) {
                    Text(first.leagueName)
                        .font(.system(size: 10, weight: .semibold, design: .rounded))
                        .foregroundStyle(palette.accentInk.opacity(0.82))
                        .lineLimit(1)
                    Text(first.displayHome)
                        .font(.system(size: 15, weight: .heavy, design: .rounded))
                        .foregroundStyle(palette.accentInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                    Text(first.displayAway)
                        .font(.system(size: 15, weight: .heavy, design: .rounded))
                        .foregroundStyle(palette.accentInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(palette.accentBg)

                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(first.timeLabel)
                            .font(.system(size: 20, weight: .heavy, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(palette.darkInk)
                        Spacer(minLength: 4)
                        Text(first.dateLabel)
                            .font(.system(size: 10, weight: .semibold, design: .rounded))
                            .foregroundStyle(palette.darkMuted)
                            .lineLimit(1)
                    }
                    Text(first.channel)
                        .font(.system(size: 11, weight: .bold, design: .rounded))
                        .foregroundStyle(first.isFreeToAir == true ? palette.accentBg : palette.darkMuted)
                        .lineLimit(1)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 9)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(palette.darkBg)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    // MARK: - Medium Widget (Sol koyu fikstür + Sağ parlak maç kartı — referans IMG_4110)
    private func mediumView(palette: TeamPalette) -> some View {
        HStack(spacing: 0) {
            // Sol Panel: Yaklaşan Fikstür (Koyu takım rengi)
            VStack(alignment: .leading, spacing: 10) {
                let upcoming = Array(entry.matches.dropFirst().prefix(2))
                ForEach(upcoming) { match in
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(match.shortHome) – \(match.shortAway)")
                            .font(.system(size: 14, weight: .bold, design: .rounded))
                            .foregroundStyle(palette.darkInk)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                        Text("\(match.dateLabel) • \(match.timeLabel)")
                            .font(.system(size: 11, weight: .medium, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(palette.darkMuted)
                            .lineLimit(1)
                        Text(match.channel)
                            .font(.system(size: 10, weight: .semibold, design: .rounded))
                            .foregroundStyle(match.isFreeToAir == true ? palette.accentBg : palette.darkMuted.opacity(0.9))
                            .lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 14)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(palette.darkBg)

            // Sağ Panel: Sıradaki Ana Maç (Parlak takım rengi)
            if let first = entry.matches.first {
                VStack(alignment: .leading, spacing: 3) {
                    Text(first.leagueName)
                        .font(.system(size: 11, weight: .semibold, design: .rounded))
                        .foregroundStyle(palette.accentInk.opacity(0.82))
                        .lineLimit(1)
                    Text(first.channel)
                        .font(.system(size: 11, weight: .bold, design: .rounded))
                        .foregroundStyle(palette.accentInk)
                        .lineLimit(1)

                    Spacer(minLength: 4)

                    Text(first.displayHome)
                        .font(.system(size: 16, weight: .heavy, design: .rounded))
                        .foregroundStyle(palette.accentInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                    Text(first.displayAway)
                        .font(.system(size: 16, weight: .heavy, design: .rounded))
                        .foregroundStyle(palette.accentInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)

                    Spacer(minLength: 4)

                    Text(first.dateLabel)
                        .font(.system(size: 11, weight: .semibold, design: .rounded))
                        .foregroundStyle(palette.accentInk.opacity(0.82))
                        .lineLimit(1)
                    Text(first.timeLabel)
                        .font(.system(size: 26, weight: .heavy, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(palette.accentInk)
                        .lineLimit(1)
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 13)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(palette.accentBg)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    // MARK: - Large Widget (Üst parlak ana maç + Alt koyu fikstür listesi — referans IMG_4111 / IMG_4112)
    private func largeView(palette: TeamPalette) -> some View {
        VStack(spacing: 0) {
            if let first = entry.matches.first {
                // Üst Parlak Bant
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(first.leagueName)
                                .font(.system(size: 13, weight: .semibold, design: .rounded))
                                .foregroundStyle(palette.accentInk.opacity(0.82))
                                .lineLimit(1)
                            Text(first.displayHome)
                                .font(.system(size: 22, weight: .heavy, design: .rounded))
                                .foregroundStyle(palette.accentInk)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                            Text(first.displayAway)
                                .font(.system(size: 22, weight: .heavy, design: .rounded))
                                .foregroundStyle(palette.accentInk)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                        }
                        Spacer(minLength: 8)
                        VStack(alignment: .trailing, spacing: 1) {
                            Text(first.channel)
                                .font(.system(size: 13, weight: .bold, design: .rounded))
                                .foregroundStyle(palette.accentInk)
                                .lineLimit(1)
                            Text(first.dateLabel)
                                .font(.system(size: 13, weight: .medium, design: .rounded))
                                .foregroundStyle(palette.accentInk.opacity(0.85))
                                .lineLimit(1)
                            Text(first.timeLabel)
                                .font(.system(size: 36, weight: .heavy, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(palette.accentInk)
                                .lineLimit(1)
                        }
                    }

                    if let cd = countdownLabel(for: first, now: entry.date) {
                        Text(cd)
                            .font(.system(size: 12, weight: .bold, design: .rounded))
                            .foregroundStyle(palette.accentInk.opacity(0.9))
                    }
                }
                .padding(.horizontal, 18)
                .padding(.top, 16)
                .padding(.bottom, 14)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(palette.accentBg)

                // Alt Koyu Fikstür Bölümü
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("Fikstür")
                            .font(.system(size: 17, weight: .heavy, design: .rounded))
                            .foregroundStyle(palette.darkInk)
                        Spacer()
                        Image(systemName: "sportscourt.fill")
                            .font(.system(size: 13))
                            .foregroundStyle(palette.darkMuted)
                    }

                    let upcoming = Array(entry.matches.dropFirst().prefix(5))
                    VStack(spacing: 11) {
                        ForEach(upcoming) { match in
                            HStack(alignment: .center, spacing: 8) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("\(match.displayHome) – \(match.displayAway)")
                                        .font(.system(size: 14, weight: .bold, design: .rounded))
                                        .foregroundStyle(palette.darkInk)
                                        .lineLimit(1)
                                    Text("\(match.leagueName), \(match.channel)")
                                        .font(.system(size: 12, weight: .medium, design: .rounded))
                                        .foregroundStyle(palette.darkMuted)
                                        .lineLimit(1)
                                }
                                Spacer(minLength: 6)
                                VStack(alignment: .trailing, spacing: 1) {
                                    Text(match.dateLabel)
                                        .font(.system(size: 12, weight: .bold, design: .rounded))
                                        .foregroundStyle(palette.darkInk)
                                        .lineLimit(1)
                                    Text(match.timeLabel)
                                        .font(.system(size: 12, weight: .medium, design: .rounded))
                                        .monospacedDigit()
                                        .foregroundStyle(palette.darkMuted)
                                        .lineLimit(1)
                                }
                            }
                        }
                    }

                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 18)
                .padding(.top, 14)
                .padding(.bottom, 12)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(palette.darkBg)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    // MARK: - Lock Screen Widgets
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
                Text("\(first.shortHome) – \(first.shortAway)")
                    .font(.headline.weight(.heavy))
                    .lineLimit(1)
                Text("\(first.dateLabel) \(first.timeLabel) • \(first.channel)")
                    .font(.caption2.weight(.medium))
                    .monospacedDigit()
                    .lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var inlineView: some View {
        if let first = entry.matches.first {
            Text("\(first.shortHome)-\(first.shortAway) • \(first.channel)")
        } else {
            Text("MatchDial")
        }
    }
}

struct NextMatchWidget: Widget {
    let kind = "MatchDialNextMatch"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NextMatchProvider()) { entry in
            let palette = teamPalette(for: entry.matches.first)
            NextMatchWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    palette.darkBg
                }
        }
        .configurationDisplayName("MatchDial")
        .description("Takım renklerine göre sıradaki maç ve fikstür listesini gösterir.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
        .contentMarginsDisabled()
    }
}
