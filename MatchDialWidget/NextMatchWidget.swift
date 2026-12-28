import WidgetKit
import SwiftUI

struct NextMatchEntry: TimelineEntry {
    let date: Date
    let matches: [MatchItem]
    let language: AppLanguage
}

struct NextMatchProvider: TimelineProvider {
    func placeholder(in context: Context) -> NextMatchEntry {
        NextMatchEntry(
            date: Date(),
            matches: Array(SampleData.payload.matches.prefix(2)),
            language: AppLanguage.current
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (NextMatchEntry) -> Void) {
        let payload = MatchDataLoader.loadCachedPayload()
        let favs = MatchDataLoader.loadFavoriteTeamIDs()
        let upcoming = MatchDataLoader.upcomingMatches(from: payload, favorites: favs, limit: 2)
        completion(NextMatchEntry(date: Date(), matches: upcoming, language: AppLanguage.current))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NextMatchEntry>) -> Void) {
        let now = Date()
        let payload = MatchDataLoader.loadCachedPayload()
        let favs = MatchDataLoader.loadFavoriteTeamIDs()
        let upcoming = MatchDataLoader.upcomingMatches(from: payload, favorites: favs, limit: 2)
        let entry = NextMatchEntry(date: now, matches: upcoming, language: AppLanguage.current)
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: now) ?? now.addingTimeInterval(1800)
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }
}

struct NextMatchWidget: Widget {
    let kind = "NextMatchWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NextMatchProvider()) { entry in
            NextMatchWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    if let first = entry.matches.first {
                        LinearGradient(
                            colors: [first.league.accentColor.opacity(0.95), first.league.accentColor.opacity(0.68)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    } else {
                        DS.Colors.surface
                    }
                }
        }
        .configurationDisplayName(L10n.tr("widget_name"))
        .description(L10n.tr("widget_desc"))
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .accessoryRectangular,
            .accessoryInline
        ])
    }
}

struct NextMatchWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: NextMatchEntry

    var body: some View {
        switch family {
        case .systemSmall:
            SmallMatchView(match: entry.matches.first, language: entry.language)
        case .systemMedium:
            MediumMatchView(matches: entry.matches, language: entry.language)
        case .accessoryRectangular:
            RectangularLockView(match: entry.matches.first, language: entry.language)
        case .accessoryInline:
            InlineLockView(match: entry.matches.first, language: entry.language)
        default:
            SmallMatchView(match: entry.matches.first, language: entry.language)
        }
    }
}

private struct SmallMatchView: View {
    let match: MatchItem?
    let language: AppLanguage

    var body: some View {
        if let match {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 4) {
                    Image(systemName: match.league.symbolName)
                        .font(.caption2)
                    Text(match.league.shortName)
                        .font(.caption2.weight(.bold))
                    Spacer()
                }
                .foregroundStyle(.white.opacity(0.9))

                Spacer()

                Text(match.compactTitle)
                    .font(.title3.weight(.heavy))
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.75)
                    .lineLimit(1)

                Text(match.shortKickoffText(language: language))
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.white.opacity(0.92))

                Text(match.channel)
                    .font(.caption2.weight(.bold))
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(.white.opacity(0.24), in: Capsule())
                    .foregroundStyle(.white)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            Text(L10n.tr("no_upcoming_match", language: language))
                .font(.caption)
                .foregroundStyle(DS.Colors.textSecondary)
        }
    }
}

private struct MediumMatchView: View {
    let matches: [MatchItem]
    let language: AppLanguage

    var body: some View {
        if let first = matches.first {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Label(first.league.localizedName(language: language), systemImage: first.league.symbolName)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.white.opacity(0.92))
                    Spacer()
                    Text(first.countdownText(language: language))
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(.white.opacity(0.22), in: Capsule())
                        .foregroundStyle(.white)
                }

                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(first.title)
                            .font(.headline.weight(.bold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Text(first.kickoffText(language: language))
                            .font(.caption.weight(.medium))
                            .foregroundStyle(.white.opacity(0.9))
                    }
                    Spacer()
                    Text(first.channel)
                        .font(.caption.weight(.bold))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(.white.opacity(0.24), in: Capsule())
                        .foregroundStyle(.white)
                        .lineLimit(1)
                }

                if matches.count > 1 {
                    let second = matches[1]
                    Divider()
                        .overlay(.white.opacity(0.25))
                    HStack {
                        Text("\(L10n.tr("next_label", language: language)): \(second.compactTitle)")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.white.opacity(0.92))
                            .lineLimit(1)
                        Spacer()
                        Text("\(second.shortKickoffText(language: language)) • \(second.channel)")
                            .font(.caption2.weight(.medium))
                            .foregroundStyle(.white.opacity(0.85))
                            .lineLimit(1)
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            Text(L10n.tr("no_upcoming_match", language: language))
                .font(.subheadline)
                .foregroundStyle(DS.Colors.textSecondary)
        }
    }
}

private struct RectangularLockView: View {
    let match: MatchItem?
    let language: AppLanguage

    var body: some View {
        if let match {
            VStack(alignment: .leading, spacing: 2) {
                Text("\(match.compactTitle) • \(match.kickoffTimeOnly(language: language))")
                    .font(.headline)
                    .lineLimit(1)
                Text("\(match.league.shortName) • \(match.channel)")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Text(L10n.tr("no_upcoming_match", language: language))
        }
    }
}

private struct InlineLockView: View {
    let match: MatchItem?
    let language: AppLanguage

    var body: some View {
        if let match {
            Text("\(match.compactTitle) \(match.kickoffTimeOnly(language: language)) \(match.channel)")
        } else {
            Text(L10n.tr("no_upcoming_match", language: language))
        }
    }
}
