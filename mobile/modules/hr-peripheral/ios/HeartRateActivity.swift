import ActivityKit
import Foundation

/// Keep in sync with targets/widget/HeartRateActivity.swift: ActivityKit matches the two by type name.
struct HeartRateAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// 0 = no heart rate yet
    var bpm: Int
  }
}

/// The Live Activity that accompanies the mirrored watch session. When a mirrored session arrives, iOS gives the app
/// 10 seconds in the background to start one (WWDC23, session 10023). All calls on the main queue.
final class HeartRateActivity {
  /// Older values show as "--". The watch delivers a new one every few seconds.
  static let staleAfter: TimeInterval = 20

  private var activity: Activity<HeartRateAttributes>?

  private func content(_ bpm: Int) -> ActivityContent<HeartRateAttributes.ContentState> {
    ActivityContent(state: .init(bpm: bpm), staleDate: Date().addingTimeInterval(Self.staleAfter))
  }

  private func isLive(_ a: Activity<HeartRateAttributes>) -> Bool {
    a.activityState == .active || a.activityState == .stale
  }

  /// Start it, or keep the running one (also one left by an earlier process: iOS relaunches the app mid-workout).
  func start() {
    if let a = activity, isLive(a) { return }
    activity = Activity<HeartRateAttributes>.activities.first(where: isLive)
    guard activity == nil, ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    do {
      activity = try Activity.request(attributes: HeartRateAttributes(), content: content(0))
    } catch {
      // The heart rate still works through the Bluetooth wake-ups; nothing the user could act on.
      NSLog("RowApp: Live Activity not started: %@", error.localizedDescription)
    }
  }

  func update(bpm: Int) {
    guard let a = activity else { return }
    let c = content(bpm)
    Task { await a.update(c) }
  }

  /// Ends every activity, including leftovers of an earlier process.
  func end() {
    activity = nil
    for a in Activity<HeartRateAttributes>.activities {
      Task { await a.end(nil, dismissalPolicy: .immediate) }
    }
  }
}
