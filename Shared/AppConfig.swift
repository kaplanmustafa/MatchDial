import Foundation

enum AppConfig {
    static let appGroupID: String = {
        if let value = Bundle.main.object(forInfoDictionaryKey: "AppGroupID") as? String,
           !value.isEmpty {
            return value
        }
        return "group.com.example.matchdial"
    }()

    static let remoteMatchesURLString: String = {
        if let value = Bundle.main.object(forInfoDictionaryKey: "RemoteMatchesURL") as? String,
           !value.isEmpty,
           !value.contains("KULLANICI_ADIN") {
            return value
        }
        return "https://raw.githubusercontent.com/KULLANICI_ADIN/matchdial-ios/main/data/matches.json"
    }()

    static var sharedDefaults: UserDefaults {
        UserDefaults(suiteName: appGroupID) ?? .standard
    }

    static let cachedPayloadKey = "cached_matches_payload_v2"
    static let favoriteTeamIDsKey = "favorite_team_ids_v2"
    static let lastSyncDateKey = "last_sync_date_v2"
    static let themeModeKey = "theme_mode_v1"
    static let languageCodeKey = "language_code_v1"

    static let defaultFavorites: Set<String> = ["galatasaray", "fenerbahce", "besiktas"]
}
