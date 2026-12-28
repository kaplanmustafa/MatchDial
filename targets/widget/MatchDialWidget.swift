import WidgetKit
import SwiftUI

struct WidgetMatch: Codable, Identifiable {
    let id: String
    let homeShort: String
    let awayShort: String
    let leagueName: String
    let kickoffText: String
    let channel: String
}

struct NextMatchEntry: TimelineEntry {
    let date: Date
    let matches: [WidgetMatch]
}

struct NextMatchProvider: TimelineProvider {
    private static let samples = [
        WidgetMatch(id: "1", homeShort: "GS", awayShort: "FB", leagueName: "Süper Lig", kickoffText: "3 Oca 20:00", channel: "beIN Sports 1"),
        WidgetMatch(id: "2", homeShort: "GS", awayShort: "RMA", leagueName: "UCL", kickoffText: "19 Oca 23:00", channel: "TRT 1"),
    ]

    func placeholder(in context: Context) -> NextMatchEntry {
        NextMatchEntry(date: Date(), matches: Self.samples)
    }

    func getSnapshot(in context: Context, completion: @escaping (NextMatchEntry) -> Void) {
        completion(NextMatchEntry(date: Date(), matches: Self.samples))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NextMatchEntry>) -> Void) {
        let now = Date()
        let entry = NextMatchEntry(date: now, matches: Self.samples)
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

struct NextMatchWidget: Widget {
    let kind = "MatchDialNextMatch"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NextMatchProvider()) { entry in
            VStack(alignment: .leading, spacing: 6) {
                if let first = entry.matches.first {
                    Text(first.leagueName)
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(.white.opacity(0.9))
                    Spacer()
                    Text("\(first.homeShort) - \(first.awayShort)")
                        .font(.title3.weight(.heavy))
                        .foregroundStyle(.white)
                    Text(first.kickoffText)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.white.opacity(0.92))
                    Text(first.channel)
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(.white.opacity(0.24), in: Capsule())
                        .foregroundStyle(.white)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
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
