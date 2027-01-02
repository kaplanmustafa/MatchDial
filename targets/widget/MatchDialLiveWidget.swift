import ActivityKit
import SwiftUI
import WidgetKit

struct MatchDialLiveWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MatchDialActivityAttributes.self) { context in
            HStack(spacing: 12) {
                Text(context.attributes.home).font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity, alignment: .leading)
                activityValue(context)
                Text(context.attributes.away).font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity, alignment: .trailing)
            }
            .padding(16)
            .activityBackgroundTint(Color(red: 0.07, green: 0.10, blue: 0.09))
            .activitySystemActionForegroundColor(.white)
            .foregroundStyle(.white)
            .widgetURL(URL(string: "matchdial://"))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.attributes.homeShort).font(.headline)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.attributes.awayShort).font(.headline)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    activityValue(context)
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
            .widgetURL(URL(string: "matchdial://"))
        }
    }

    @ViewBuilder private func activityValue(_ context: ActivityViewContext<MatchDialActivityAttributes>) -> some View {
        if context.isStale {
            Text(context.state.staleLabel).font(.caption).multilineTextAlignment(.center)
        } else if let score = context.state.score {
            Text(score).font(.title2.weight(.semibold).monospacedDigit())
        } else if context.state.kickoff > Date() {
            VStack(spacing: 4) {
                Text(context.state.kickoffLabel).font(.caption2)
                Text(timerInterval: Date()...max(Date(), context.state.kickoff), countsDown: true)
                    .font(.headline.monospacedDigit()).multilineTextAlignment(.center)
            }
        } else {
            Text(context.state.staleLabel).font(.caption).multilineTextAlignment(.center)
        }
    }
}
