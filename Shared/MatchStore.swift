import Foundation
import WidgetKit

enum MatchFilter: Hashable, Identifiable {
    case all
    case favorites
    case league(League)

    var id: String {
        switch self {
        case .all: return "all"
        case .favorites: return "favorites"
        case .league(let league): return league.rawValue
        }
    }

    func title(language: AppLanguage) -> String {
        switch self {
        case .all: return L10n.tr("filter_all", language: language)
        case .favorites: return L10n.tr("filter_favorites", language: language)
        case .league(let league): return league.localizedName(language: language)
        }
    }
}

enum MatchDataLoader {
    static func loadCachedPayload() -> MatchesPayload {
        if let data = AppConfig.sharedDefaults.data(forKey: AppConfig.cachedPayloadKey),
           let decoded = try? DateFormatting.makeDecoder().decode(MatchesPayload.self, from: data) {
            return decoded
        }
        if let bundledURL = Bundle.main.url(forResource: "matches", withExtension: "json"),
           let data = try? Data(contentsOf: bundledURL),
           let decoded = try? DateFormatting.makeDecoder().decode(MatchesPayload.self, from: data) {
            return decoded
        }
        return SampleData.payload
    }

    static func saveCachedPayload(_ payload: MatchesPayload) {
        if let encoded = try? DateFormatting.makeEncoder().encode(payload) {
            AppConfig.sharedDefaults.set(encoded, forKey: AppConfig.cachedPayloadKey)
            AppConfig.sharedDefaults.set(Date(), forKey: AppConfig.lastSyncDateKey)
        }
    }

    static func loadFavoriteTeamIDs() -> Set<String> {
        if let stored = AppConfig.sharedDefaults.stringArray(forKey: AppConfig.favoriteTeamIDsKey) {
            return Set(stored)
        }
        return AppConfig.defaultFavorites
    }

    static func saveFavoriteTeamIDs(_ ids: Set<String>) {
        AppConfig.sharedDefaults.set(Array(ids).sorted(), forKey: AppConfig.favoriteTeamIDsKey)
        WidgetCenter.shared.reloadAllTimelines()
    }

    static func fetchRemotePayload() async throws -> MatchesPayload {
        guard !AppConfig.remoteMatchesURLString.contains("KULLANICI_ADIN"),
              let url = URL(string: AppConfig.remoteMatchesURLString) else {
            return loadCachedPayload()
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        let decoded = try DateFormatting.makeDecoder().decode(MatchesPayload.self, from: data)
        saveCachedPayload(decoded)
        WidgetCenter.shared.reloadAllTimelines()
        return decoded
    }

    static func upcomingMatches(from payload: MatchesPayload, favorites: Set<String>, limit: Int = 5) -> [MatchItem] {
        let cutoff = Date().addingTimeInterval(-7200)
        let sorted = payload.matches
            .filter { $0.kickoffUTC >= cutoff }
            .sorted { $0.kickoffUTC < $1.kickoffUTC }

        let favMatches = sorted.filter { $0.involves(favoriteIDs: favorites) }
        if !favMatches.isEmpty {
            return Array(favMatches.prefix(limit))
        }
        return Array(sorted.prefix(limit))
    }
}

@MainActor
final class MatchStore: ObservableObject {
    @Published private(set) var payload: MatchesPayload
    @Published private(set) var favoriteTeamIDs: Set<String>
    @Published var themeMode: ThemeMode {
        didSet {
            AppConfig.sharedDefaults.set(themeMode.rawValue, forKey: AppConfig.themeModeKey)
        }
    }
    @Published var language: AppLanguage {
        didSet {
            AppConfig.sharedDefaults.set(language.rawValue, forKey: AppConfig.languageCodeKey)
            WidgetCenter.shared.reloadAllTimelines()
        }
    }
    @Published var isRefreshing = false
    @Published var lastError: String?
    @Published var lastSyncDate: Date?

    init() {
        self.payload = MatchDataLoader.loadCachedPayload()
        self.favoriteTeamIDs = MatchDataLoader.loadFavoriteTeamIDs()
        let savedTheme = AppConfig.sharedDefaults.string(forKey: AppConfig.themeModeKey) ?? ThemeMode.system.rawValue
        self.themeMode = ThemeMode(rawValue: savedTheme) ?? .system
        self.language = AppLanguage.current
        self.lastSyncDate = AppConfig.sharedDefaults.object(forKey: AppConfig.lastSyncDateKey) as? Date
    }

    func refresh() async {
        isRefreshing = true
        lastError = nil
        defer { isRefreshing = false }
        do {
            let remote = try await MatchDataLoader.fetchRemotePayload()
            self.payload = remote
            self.lastSyncDate = Date()
        } catch {
            self.lastError = L10n.tr("sync_error", language: language)
        }
    }

    func toggleFavorite(teamID: String) {
        if favoriteTeamIDs.contains(teamID) {
            favoriteTeamIDs.remove(teamID)
        } else {
            favoriteTeamIDs.insert(teamID)
        }
        MatchDataLoader.saveFavoriteTeamIDs(favoriteTeamIDs)
    }

    func isFavorite(_ teamID: String) -> Bool {
        favoriteTeamIDs.contains(teamID)
    }

    var allTeams: [TeamInfo] {
        var map: [String: TeamInfo] = [:]
        for match in payload.matches {
            map[match.homeTeam.id] = match.homeTeam
            map[match.awayTeam.id] = match.awayTeam
        }
        return map.values.sorted { lhs, rhs in
            if lhs.country == "TR" && rhs.country != "TR" { return true }
            if lhs.country != "TR" && rhs.country == "TR" { return false }
            return lhs.name.localizedCompare(rhs.name) == .orderedAscending
        }
    }

    func filteredMatches(filter: MatchFilter, searchText: String) -> [MatchItem] {
        let cutoff = Date().addingTimeInterval(-7200)
        var list = payload.matches
            .filter { $0.kickoffUTC >= cutoff }
            .sorted { $0.kickoffUTC < $1.kickoffUTC }

        switch filter {
        case .all:
            break
        case .favorites:
            list = list.filter { $0.involves(favoriteIDs: favoriteTeamIDs) }
        case .league(let league):
            list = list.filter { $0.league == league }
        }

        let trimmed = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            let q = trimmed.lowercased(with: language.locale)
            list = list.filter { match in
                match.homeTeam.name.lowercased(with: language.locale).contains(q)
                || match.awayTeam.name.lowercased(with: language.locale).contains(q)
                || match.channel.lowercased(with: language.locale).contains(q)
                || match.league.localizedName(language: language).lowercased(with: language.locale).contains(q)
            }
        }
        return list
    }

    var heroMatch: MatchItem? {
        MatchDataLoader.upcomingMatches(from: payload, favorites: favoriteTeamIDs, limit: 1).first
    }
}
