import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

// MARK: - Theme Mode (System / Light / Dark)
enum ThemeMode: String, CaseIterable, Identifiable {
    case system
    case light
    case dark

    var id: String { rawValue }

    var colorScheme: ColorScheme? {
        switch self {
        case .system: return nil
        case .light: return .light
        case .dark: return .dark
        }
    }

    func title(language: AppLanguage) -> String {
        switch self {
        case .system: return L10n.tr("theme_system", language: language)
        case .light: return L10n.tr("theme_light", language: language)
        case .dark: return L10n.tr("theme_dark", language: language)
        }
    }
}

// MARK: - MatchDial Design System Tokens
enum DS {
    enum Spacing {
        static let xxs: CGFloat = 4
        static let xs: CGFloat = 8
        static let sm: CGFloat = 12
        static let md: CGFloat = 16
        static let lg: CGFloat = 20
        static let xl: CGFloat = 24
        static let xxl: CGFloat = 32
    }

    enum Radius {
        static let sm: CGFloat = 8
        static let md: CGFloat = 12
        static let lg: CGFloat = 16
        static let xl: CGFloat = 22
        static let pill: CGFloat = 999
    }

    enum Colors {
        // Adaptive semantic surfaces for Light & Dark modes
        static let canvas = dynamicColor(
            light: UIColor(red: 0.96, green: 0.97, blue: 0.98, alpha: 1),
            dark: UIColor(red: 0.05, green: 0.07, blue: 0.09, alpha: 1)
        )
        static let surface = dynamicColor(
            light: UIColor(red: 1.00, green: 1.00, blue: 1.00, alpha: 1),
            dark: UIColor(red: 0.10, green: 0.13, blue: 0.16, alpha: 1)
        )
        static let surfaceElevated = dynamicColor(
            light: UIColor(red: 0.93, green: 0.95, blue: 0.96, alpha: 1),
            dark: UIColor(red: 0.14, green: 0.18, blue: 0.22, alpha: 1)
        )
        static let border = dynamicColor(
            light: UIColor(red: 0.86, green: 0.89, blue: 0.91, alpha: 1),
            dark: UIColor(red: 0.20, green: 0.25, blue: 0.30, alpha: 1)
        )
        static let textPrimary = dynamicColor(
            light: UIColor(red: 0.07, green: 0.10, blue: 0.13, alpha: 1),
            dark: UIColor(red: 0.95, green: 0.97, blue: 0.98, alpha: 1)
        )
        static let textSecondary = dynamicColor(
            light: UIColor(red: 0.38, green: 0.44, blue: 0.50, alpha: 1),
            dark: UIColor(red: 0.63, green: 0.69, blue: 0.75, alpha: 1)
        )
        // Brand tokens (Pitch Emerald)
        static let brand = dynamicColor(
            light: UIColor(red: 0.05, green: 0.52, blue: 0.34, alpha: 1),
            dark: UIColor(red: 0.16, green: 0.76, blue: 0.51, alpha: 1)
        )
        static let brandSoft = dynamicColor(
            light: UIColor(red: 0.05, green: 0.52, blue: 0.34, alpha: 0.12),
            dark: UIColor(red: 0.16, green: 0.76, blue: 0.51, alpha: 0.18)
        )
        static let freeBadge = dynamicColor(
            light: UIColor(red: 0.07, green: 0.56, blue: 0.30, alpha: 1),
            dark: UIColor(red: 0.24, green: 0.82, blue: 0.50, alpha: 1)
        )
        static let warning = dynamicColor(
            light: UIColor(red: 0.90, green: 0.60, blue: 0.05, alpha: 1),
            dark: UIColor(red: 0.98, green: 0.75, blue: 0.20, alpha: 1)
        )

        private static func dynamicColor(light: UIColor, dark: UIColor) -> Color {
            Color(UIColor { traits in
                traits.userInterfaceStyle == .dark ? dark : light
            })
        }
    }

    enum Typography {
        static let display = Font.system(size: 26, weight: .heavy, design: .rounded)
        static let title = Font.system(size: 20, weight: .bold, design: .rounded)
        static let headline = Font.system(size: 16, weight: .semibold, design: .default)
        static let body = Font.system(size: 15, weight: .regular, design: .default)
        static let callout = Font.system(size: 13, weight: .semibold, design: .default)
        static let caption = Font.system(size: 12, weight: .medium, design: .default)
        static let micro = Font.system(size: 11, weight: .bold, design: .rounded)
    }
}

// MARK: - Competition Accent Colors
extension League {
    var accentColor: Color {
        switch self {
        case .superLig:
            return Color(red: 0.85, green: 0.16, blue: 0.22)
        case .championsLeague:
            return Color(red: 0.12, green: 0.26, blue: 0.72)
        case .europaLeague:
            return Color(red: 0.93, green: 0.44, blue: 0.08)
        case .conferenceLeague:
            return Color(red: 0.05, green: 0.60, blue: 0.34)
        case .turkishCup:
            return Color(red: 0.56, green: 0.18, blue: 0.28)
        }
    }
}

// MARK: - Reusable Design System Components
struct DSCard<Content: View>: View {
    let padding: CGFloat
    @ViewBuilder let content: () -> Content

    init(padding: CGFloat = DS.Spacing.md, @ViewBuilder content: @escaping () -> Content) {
        self.padding = padding
        self.content = content
    }

    var body: some View {
        content()
            .padding(padding)
            .background(DS.Colors.surface, in: RoundedRectangle(cornerRadius: DS.Radius.lg, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: DS.Radius.lg, style: .continuous)
                    .stroke(DS.Colors.border, lineWidth: 1)
            )
    }
}

struct DSFilterChip: View {
    let title: String
    let isActive: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(DS.Typography.callout)
                .padding(.horizontal, DS.Spacing.md - 2)
                .padding(.vertical, DS.Spacing.xs)
                .background(isActive ? DS.Colors.brand : DS.Colors.surface, in: Capsule())
                .foregroundStyle(isActive ? Color.white : DS.Colors.textPrimary)
                .overlay(
                    Capsule()
                        .stroke(isActive ? Color.clear : DS.Colors.border, lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }
}

struct DSChannelPill: View {
    let channel: String
    let isFree: Bool
    let onDarkHero: Bool

    var body: some View {
        HStack(spacing: DS.Spacing.xxs) {
            Image(systemName: isFree ? "tv.fill" : "tv")
                .font(.system(size: 10, weight: .bold))
            Text(channel)
                .font(DS.Typography.micro)
                .lineLimit(1)
        }
        .padding(.horizontal, 9)
        .padding(.vertical, 4)
        .background(backgroundColor, in: Capsule())
        .foregroundStyle(foregroundColor)
    }

    private var backgroundColor: Color {
        if onDarkHero { return Color.white.opacity(0.22) }
        return isFree ? DS.Colors.freeBadge.opacity(0.16) : DS.Colors.brandSoft
    }

    private var foregroundColor: Color {
        if onDarkHero { return .white }
        return isFree ? DS.Colors.freeBadge : DS.Colors.brand
    }
}
