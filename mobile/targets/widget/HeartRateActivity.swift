import ActivityKit
import SwiftUI
import WidgetKit

/// Keep in sync with modules/hr-peripheral/ios/HeartRateActivity.swift: ActivityKit matches the two by type name.
struct HeartRateAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// 0 = no heart rate yet
    var bpm: Int
  }
}

@main
struct RowAppWidgets: WidgetBundle {
  var body: some Widget { HeartRateActivityWidget() }
}

struct HeartRateActivityWidget: Widget {
  private let accent = Color(red: 0.25, green: 0.71, blue: 1)

  var body: some WidgetConfiguration {
    ActivityConfiguration(for: HeartRateAttributes.self) { context in
      HStack {
        Text(verbatim: "RowApp").font(.headline)
        Spacer()
        heart
        value(context).font(.system(size: 40, weight: .bold))
      }
      .foregroundStyle(.white)
      .padding(.horizontal, 20)
      .padding(.vertical, 12)
      .activityBackgroundTint(Color(red: 0.04, green: 0.08, blue: 0.13))
      .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { heart.font(.title) }
        DynamicIslandExpandedRegion(.trailing) { value(context).font(.title.bold()) }
      } compactLeading: {
        heart
      } compactTrailing: {
        value(context)
      } minimal: {
        value(context)
      }
      .keylineTint(accent)
    }
  }

  private var heart: some View { Image(systemName: "heart.fill").foregroundStyle(accent) }

  /// "--" also when the app has not updated it for a while, so an old heart rate never looks current.
  private func value(_ context: ActivityViewContext<HeartRateAttributes>) -> some View {
    let bpm = context.isStale ? 0 : context.state.bpm
    return Text(verbatim: bpm > 0 ? String(bpm) : "--").monospacedDigit()
  }
}
