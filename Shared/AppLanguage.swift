import Foundation

enum AppLanguage: String, CaseIterable, Identifiable {
    case system = "system"
    case tr = "tr"
    case en = "en"
    case de = "de"
    case fr = "fr"
    case es = "es"
    case it = "it"
    case ptBR = "pt-BR"
    case nl = "nl"
    case ar = "ar"
    case ja = "ja"

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .system: return "System / Sistem"
        case .tr: return "Türkçe"
        case .en: return "English"
        case .de: return "Deutsch"
        case .fr: return "Français"
        case .es: return "Español"
        case .it: return "Italiano"
        case .ptBR: return "Português (BR)"
        case .nl: return "Nederlands"
        case .ar: return "العربية"
        case .ja: return "日本語"
        }
    }

    var locale: Locale {
        switch self {
        case .system: return Locale.current
        default: return Locale(identifier: rawValue)
        }
    }

    var isRTL: Bool {
        resolvedCode == "ar"
    }

    var resolvedCode: String {
        if self != .system { return rawValue }
        let preferred = Locale.preferredLanguages.first ?? "en"
        if preferred.hasPrefix("pt") { return "pt-BR" }
        let prefix = String(preferred.prefix(2))
        let supported = ["tr", "en", "de", "fr", "es", "it", "nl", "ar", "ja"]
        return supported.contains(prefix) ? prefix : "en"
    }

    static var current: AppLanguage {
        let saved = AppConfig.sharedDefaults.string(forKey: AppConfig.languageCodeKey) ?? "system"
        return AppLanguage(rawValue: saved) ?? .system
    }
}

enum L10n {
    private static func bundle(for language: AppLanguage) -> Bundle {
        let code = language.resolvedCode
        if let path = Bundle.main.path(forResource: code, ofType: "lproj"),
           let b = Bundle(path: path) {
            return b
        }
        if let path = Bundle.main.path(forResource: "en", ofType: "lproj"),
           let b = Bundle(path: path) {
            return b
        }
        return .main
    }

    static func tr(_ key: String, language: AppLanguage = AppLanguage.current) -> String {
        let b = bundle(for: language)
        return NSLocalizedString(key, tableName: "Localizable", bundle: b, value: key, comment: "")
    }

    static func format(_ key: String, language: AppLanguage = AppLanguage.current, _ args: CVarArg...) -> String {
        let fmt = tr(key, language: language)
        return String(format: fmt, locale: language.locale, arguments: args)
    }
}
