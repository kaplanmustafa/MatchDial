import ActivityKit
import SwiftUI
import WidgetKit

struct MatchDialLiveWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MatchDialActivityAttributes.self) { context in
            VStack(spacing: 8) {
                if !context.isStale, let label = context.state.statusLabel, context.state.score != nil {
                    HStack(spacing: 8) {
                        Text(label).font(.caption.weight(.semibold))
                        if let clock = context.state.clock { Text(clock).font(.caption.monospacedDigit()) }
                    }.foregroundStyle(.secondary)
                }
                HStack(spacing: 8) {
                    Text(context.attributes.home).font(.subheadline.weight(.semibold))
                        .lineLimit(2).minimumScaleFactor(0.75).frame(maxWidth: .infinity, alignment: .leading)
                    activityValue(context)
                    Text(context.attributes.away).font(.subheadline.weight(.semibold))
                        .lineLimit(2).minimumScaleFactor(0.75).frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
            .padding(16)
            .activityBackgroundTint(Color(red: 0.07, green: 0.10, blue: 0.09))
            .activitySystemActionForegroundColor(.white)
            .foregroundStyle(.white)
            .widgetURL(route(context))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.attributes.homeShort).font(.headline).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.attributes.awayShort).font(.headline).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 8) {
                        activityValue(context)
                        if !context.isStale, let label = context.state.statusLabel, context.state.score != nil {
                            Text([label, context.state.clock].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
            } compactLeading: {
                Text(context.attributes.homeShort).font(.caption2.weight(.semibold)).lineLimit(1)
            } compactTrailing: {
                if !context.isStale, let score = context.state.score {
                    Text(score).font(.caption2.monospacedDigit())
                } else {
                    Text(context.attributes.awayShort).font(.caption2.weight(.semibold)).lineLimit(1)
                }
            } minimal: {
                Image(systemName: "sportscourt")
            }
            .widgetURL(route(context))
        }
    }
    private func route(_ context: ActivityViewContext<MatchDialActivityAttributes>) -> URL? {
        URL(string: "matchdial://match/" + context.attributes.matchId)
    }
    @ViewBuilder private func activityValue(_ context: ActivityViewContext<MatchDialActivityAttributes>) -> some View {
        if context.isStale {
            Text(context.state.staleLabel).font(.caption).multilineTextAlignment(.center)
        } else if let score = context.state.score {
            Text(score).font(.title.weight(.semibold).monospacedDigit()).lineLimit(1).fixedSize()
        } else if context.state.kickoff > Date() {
            VStack(spacing: 4) {
                Text(context.state.kickoffLabel).font(.caption2)
                Text(timerInterval: Date()...context.state.kickoff, countsDown: true)
                    .font(.headline.monospacedDigit()).multilineTextAlignment(.center)
            }
        } else {
            Text(context.state.staleLabel).font(.caption).multilineTextAlignment(.center)
        }
    }
}
