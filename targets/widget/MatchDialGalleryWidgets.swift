import AppIntents
import SwiftUI
import WidgetKit

// The classic widget remains a separate, unchanged gallery choice.
// Every variant uses the same team intent and fixture data source.
private struct GalleryFixtureProvider: AppIntentTimelineProvider {
    private let base = NextMatchProvider()

    func placeholder(in context: Context) -> NextMatchEntry {
        let now = Date()
        let formatter = ISO8601DateFormatter()
        func sample(_ id: String, _ away: String, _ short: String, days: Double) -> WidgetMatch {
            let date = now.addingTimeInterval(days * 86_400)
            return WidgetMatch(id: id, homeId: "galatasaray", awayId: nil,
                homeName: "Galatasaray", awayName: away, homeShort: "GS", awayShort: short,
                league: "super_lig", leagueName: "Süper Lig", kickoffUTC: formatter.string(from: date),
                kickoffText: "", channel: "beIN Sports", isFreeToAir: false, isFavorite: true,
                status: "scheduled", homeScore: nil, awayScore: nil, displayClock: nil)
        }
        return NextMatchEntry(date: now, activeTeamKey: "galatasaray",
            activeTeamName: "Galatasaray",
            matches: [sample("preview-1", "Beşiktaş", "BJK", days: 0.125),
                      sample("preview-2", "Samsunspor", "SAM", days: 5),
                      sample("preview-3", "Konyaspor", "KON", days: 12),
                      sample("preview-4", "Trabzonspor", "TS", days: 19)],
            recentResults: [], standing: nil, fixtureOffset: 0)
    }

    func snapshot(for configuration: SelectTeamIntent, in context: Context) async -> NextMatchEntry {
        if context.isPreview { return placeholder(in: context) }
        return await base.snapshot(for: configuration, in: context)
    }

    func timeline(for configuration: SelectTeamIntent, in context: Context) async -> Timeline<NextMatchEntry> {
        await base.timeline(for: configuration, in: context)
    }
}

private enum GalleryStyle {
    case minimal, countdown, fixtures
}

private struct GalleryWidgetView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var colorScheme
    let entry: NextMatchEntry
    let style: GalleryStyle

    private var accent: Color {
        colorScheme == .dark ? Color(red: 0.36, green: 0.85, blue: 0.64)
            : Color(red: 0.04, green: 0.39, blue: 0.24)
    }

    private var surface: Color {
        colorScheme == .dark ? Color(red: 0.08, green: 0.10, blue: 0.10) : .white
    }

    var body: some View {
        Group {
            if let match = entry.matches.first {
                switch style {
                case .minimal: minimal(match)
                case .countdown: countdown(match)
                case .fixtures: fixtures
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    Image(systemName: "calendar")
                        .font(.title2)
                        .foregroundStyle(accent)
                    Text("Yaklaşan maç yok").font(.headline)
                    Text("Takım seç veya daha sonra tekrar kontrol et.")
                        .font(.caption).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }
        }
        .containerBackground(for: .widget) { surface }
        .widgetURL(URL(string: "matchdial://"))
    }

    private func caption(_ title: String, icon: String) -> some View {
        Label(title, systemImage: icon)
            .font(.caption2)
            .foregroundStyle(accent)
            .lineLimit(1)
    }

    private func teams(_ match: WidgetMatch) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(match.homeName).lineLimit(1)
            Text(match.awayName).lineLimit(1)
        }
        .font(.headline)
        .minimumScaleFactor(0.75)
    }

    private func kickoff(_ match: WidgetMatch) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(match.timeTR.isEmpty ? "—" : match.timeTR)
                .font(.system(size: 28, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(match.shortDateTR)
                .font(.caption2)
                .foregroundStyle(.secondary)
                .lineLimit(1)
        }
    }

    private func minimal(_ match: WidgetMatch) -> some View {
        VStack(alignment: .leading, spacing: family == .systemSmall ? 4 : 8) {
            caption("Sonraki maç", icon: "sportscourt")
            Spacer(minLength: 0)
            if family == .systemSmall {
                Text("\(match.homeShort) – \(match.awayShort)")
                    .font(.headline).lineLimit(1).minimumScaleFactor(0.75)
                kickoff(match)
            } else {
                HStack(alignment: .center, spacing: 16) {
                    teams(match)
                    Spacer(minLength: 0)
                    kickoff(match)
                }
            }
            Spacer(minLength: 0)
            Label(match.shortChannel.isEmpty ? "Kanal belirsiz" : match.shortChannel, systemImage: "tv")
                .font(.caption2).foregroundStyle(.secondary).lineLimit(1)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func countdown(_ match: WidgetMatch) -> some View {
        let now = Date()
        return VStack(alignment: .leading, spacing: 8) {
            caption("Maça kalan süre", icon: "clock")
            Spacer(minLength: 0)
            if let kickoff = match.kickoffDate, kickoff > now {
                if kickoff.timeIntervalSince(now) >= 86_400 {
                    // A fixed days-and-hours interval avoids a wide timer on small widgets.
                    Text(kickoff, style: .relative)
                        .font(.system(size: 25, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                        .lineLimit(1).minimumScaleFactor(0.65)
                        .foregroundStyle(accent)
                } else {
                    Text(timerInterval: now...kickoff, countsDown: true)
                        .font(.system(size: 30, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                        .lineLimit(1).minimumScaleFactor(0.65)
                        .foregroundStyle(accent)
                }
            } else {
                Text("Başlama saati geçti")
                    .font(.headline).foregroundStyle(.secondary)
                    .lineLimit(2)
            }
            Text("\(match.homeShort) – \(match.awayShort)")
                .font(.headline).lineLimit(1)
            Spacer(minLength: 0)
            Text("\(match.shortDateTR) · \(match.timeTR)")
                .font(.caption2).foregroundStyle(.secondary).lineLimit(1)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var fixtures: some View {
        VStack(alignment: .leading, spacing: 8) {
            caption("Yaklaşan maçlar", icon: "calendar")
            let limit = family == .systemLarge ? 4 : 2
            ForEach(Array(entry.matches.prefix(limit))) { match in
                if match.id != entry.matches.first?.id { Divider() }
                HStack(alignment: .center, spacing: 8) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(match.homeShort) – \(match.awayShort)")
                            .font(.subheadline.weight(.semibold)).lineLimit(1)
                        Text(match.shortChannel.isEmpty ? match.leagueName : match.shortChannel)
                            .font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Spacer(minLength: 4)
                    VStack(alignment: .trailing, spacing: 2) {
                        Text(match.timeTR).font(.subheadline.weight(.semibold)).monospacedDigit()
                        Text(match.shortDateTR).font(.caption2).foregroundStyle(.secondary)
                    }
                    .lineLimit(1)
                }
                .frame(maxHeight: .infinity)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct MinimalMatchWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "MatchDialMinimal", intent: SelectTeamIntent.self,
                               provider: GalleryFixtureProvider()) { entry in
            GalleryWidgetView(entry: entry, style: .minimal)
        }
        .configurationDisplayName("Minimal")
        .description("Sadece sıradaki maç, saat ve yayın kanalı.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct CountdownMatchWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "MatchDialCountdown", intent: SelectTeamIntent.self,
                               provider: GalleryFixtureProvider()) { entry in
            GalleryWidgetView(entry: entry, style: .countdown)
        }
        .configurationDisplayName("Geri Sayım")
        .description("Sıradaki maçın başlama saatine kalan süre.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct FixturesMatchWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "MatchDialFixtures", intent: SelectTeamIntent.self,
                               provider: GalleryFixtureProvider()) { entry in
            GalleryWidgetView(entry: entry, style: .fixtures)
        }
        .configurationDisplayName("Fikstür")
        .description("Yaklaşan maçları saatleri ve yayın kanallarıyla birlikte gösterir.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}
