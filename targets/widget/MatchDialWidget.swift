import WidgetKit
import SwiftUI

private let appGroupID = "group.com.kaplanmustafa.matchdial"
private let widgetStorageKey = "widget_payload_v1"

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
        let isoWithFractional = ISO8601DateFormatter()
        isoWithFractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let parsed = isoWithFractional.date(from: kickoffUTC) {
            return parsed
        }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        return iso.date(from: kickoffUTC)
    }
}

struct WidgetSharedPayload: Codable {
    let updatedAt: String?
    let language: String?
    let favoriteIds: [String]?
    let matches: [WidgetMatch]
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
            homeName: "Galatasaray",
            awayName: "Fenerbahçe",
            homeShort: "GS",
            awayShort: "FB",
            league: "super_lig",
            leagueName: "Süper Lig",
            kickoffUTC: nil,
            kickoffText: "3 Oca 20:00",
            channel: "beIN Sports 1",
            isFreeToAir: false,
            isFavorite: true
        ),
        WidgetMatch(
            id: "sample-2",
            homeName: "Galatasaray",
            awayName: "Real Madrid",
            homeShort: "GS",
            awayShort: "RMA",
            league: "champions_league",
            leagueName: "UCL",
            kickoffUTC: nil,
            kickoffText: "19 Oca 23:00",
            channel: "TRT 1",
            isFreeToAir: true,
            isFavorite: true
        ),
    ]

    private func loadSharedMatches(now: Date) -> (matches: [WidgetMatch], isPlaceholder: Bool) {
        guard
            let defaults = UserDefaults(suiteName: appGroupID),
            let raw = defaults.string(forKey: widgetStorageKey),
            let data = raw.data(using: .utf8),
            let payload = try? JSONDecoder().decode(WidgetSharedPayload.self, from: data),
            !payload.matches.isEmpty
        else {
            return (Self.samples, true)
        }

        let cutoff = now.addingTimeInterval(-110 * 60)
        let upcoming = payload.matches.filter { match in
            guard let kickoffDate = match.kickoffDate else { return true }
            return kickoffDate >= cutoff
        }

        let finalMatches = upcoming.isEmpty ? payload.matches : upcoming
        return (finalMatches, false)
    }

    func placeholder(in context: Context) -> NextMatchEntry {
        NextMatchEntry(date: Date(), matches: Self.samples, isPlaceholderData: true)
    }

    func getSnapshot(in context: Context, completion: @escaping (NextMatchEntry) -> Void) {
        let now = Date()
        let loaded = loadSharedMatches(now: now)
        completion(NextMatchEntry(date: now, matches: loaded.matches, isPlaceholderData: loaded.isPlaceholder))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NextMatchEntry>) -> Void) {
        let now = Date()
        let loaded = loadSharedMatches(now: now)
        let entry = NextMatchEntry(date: now, matches: loaded.matches, isPlaceholderData: loaded.isPlaceholder)
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: now) ?? now.addingTimeInterval(1800)
        completion(Timeline(entries: [entry], policy: .after(next)))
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
        switch family {
        case .systemMedium:
            mediumView
        case .accessoryRectangular:
            rectangularView
        case .accessoryInline:
            inlineView
        default:
            smallView
        }
    }

    private var smallView: some View {
        VStack(alignment: .leading, spacing: 5) {
            if let first = entry.matches.first {
                HStack(spacing: 4) {
                    Text(first.leagueName)
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(.white.opacity(0.9))
                        .lineLimit(1)
                    Spacer(minLength: 2)
                    if first.isFavorite == true {
                        Image(systemName: "star.fill")
                            .font(.system(size: 10))
                            .foregroundStyle(.yellow)
                    }
                }
                Spacer()
                Text("\(first.homeShort) - \(first.awayShort)")
                    .font(.title3.weight(.heavy))
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.75)
                    .lineLimit(1)
                Text(first.kickoffText)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.white.opacity(0.92))
                    .lineLimit(1)
                Text(first.channel)
                    .font(.caption2.weight(.bold))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(.white.opacity(0.24), in: Capsule())
                    .foregroundStyle(.white)
                    .lineLimit(1)
            } else {
                Text("MatchDial")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(.white)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var mediumView: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let first = entry.matches.first {
                HStack(alignment: .center, spacing: 8) {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 4) {
                            if first.isFavorite == true {
                                Image(systemName: "star.fill")
                                    .font(.system(size: 10))
                                    .foregroundStyle(.yellow)
                            }
                            Text(first.leagueName)
                                .font(.caption2.weight(.bold))
                                .foregroundStyle(.white.opacity(0.9))
                                .lineLimit(1)
                        }
                        Text("\(first.homeShort) - \(first.awayShort)")
                            .font(.title3.weight(.heavy))
                            .foregroundStyle(.white)
                        Text(first.kickoffText)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.white.opacity(0.92))
                    }
                    Spacer()
                    Text(first.channel)
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(.white.opacity(0.24), in: Capsule())
                        .foregroundStyle(.white)
                        .lineLimit(1)
                }

                let upcoming = Array(entry.matches.dropFirst().prefix(2))
                if !upcoming.isEmpty {
                    Divider()
                        .overlay(.white.opacity(0.25))
                    VStack(spacing: 4) {
                        ForEach(upcoming) { match in
                            HStack(spacing: 6) {
                                Text("\(match.homeShort) - \(match.awayShort)")
                                    .font(.caption.weight(.bold))
                                    .foregroundStyle(.white)
                                Text(match.kickoffText)
                                    .font(.caption2)
                                    .foregroundStyle(.white.opacity(0.82))
                                    .lineLimit(1)
                                Spacer()
                                Text(match.channel)
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(.white.opacity(0.95))
                                    .lineLimit(1)
                            }
                        }
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var rectangularView: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let first = entry.matches.first {
                Text(first.leagueName)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
                Text("\(first.homeShort) - \(first.awayShort)")
                    .font(.headline.weight(.bold))
                    .lineLimit(1)
                Text("\(first.kickoffText) • \(first.channel)")
                    .font(.caption2)
                    .lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var inlineView: some View {
        if let first = entry.matches.first {
            Text("\(first.homeShort)-\(first.awayShort) • \(first.channel)")
        } else {
            Text("MatchDial")
        }
    }
}

struct NextMatchWidget: Widget {
    let kind = "MatchDialNextMatch"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NextMatchProvider()) { entry in
            NextMatchWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    LinearGradient(
                        colors: [Color(red: 0.05, green: 0.52, blue: 0.34), Color(red: 0.04, green: 0.35, blue: 0.24)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                }
        }
        .configurationDisplayName("MatchDial")
        .description("Sıradaki maç tarihini ve yayın kanalını gösterir.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}
