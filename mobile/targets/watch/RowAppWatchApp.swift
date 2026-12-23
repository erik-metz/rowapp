import HealthKit
import SwiftUI
import WatchKit

/// Lets the iPhone open the watch app and start the heart rate (HKHealthStore.startWatchApp on the phone).
final class AppDelegate: NSObject, WKApplicationDelegate {
  func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
    Task { @MainActor in await WorkoutManager.shared.start() }
  }
}

@main
struct RowAppWatchApp: App {
  @WKApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
  @StateObject private var workout = WorkoutManager.shared

  var body: some Scene {
    WindowGroup {
      ContentView()
        .environmentObject(workout)
        .task { await workout.requestAuthorization() }
    }
  }
}

/// Heart rate (and the time during a workout) only: Connect in the phone app starts the heart rate, the RowApp browser
/// starts and ends the workout (via the iPhone), never the watch.
struct ContentView: View {
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    VStack(spacing: 8) {
      if workout.running {
        // one line on every watch size, also with three digits: the number shrinks before it would wrap
        HStack(alignment: .firstTextBaseline, spacing: 4) {
          Image(systemName: "heart.fill").foregroundStyle(.red)
          Text(workout.heartRate > 0 ? "\(workout.heartRate)" : "--")
            .font(.system(size: 48, weight: .bold, design: .rounded))
            .monospacedDigit()
            .minimumScaleFactor(0.5)
            .layoutPriority(1)
          Text("bpm").font(.footnote).foregroundStyle(.secondary).fixedSize()
        }
        .lineLimit(1)
        if let start = workout.recordStart {
          Text(timerInterval: start...Date.distantFuture, countsDown: false)
            .font(.title3.monospacedDigit())
        }
        if !workout.phoneConnected {
          Image(systemName: "iphone.slash").foregroundStyle(.orange)
        }
      } else {
        Image(systemName: "figure.indoor.rowing").font(.largeTitle).foregroundStyle(.tint)
        Text("Indoor rowing").font(.headline)
      }
      if let error = workout.errorText {
        Text(error).font(.footnote).foregroundStyle(.orange).multilineTextAlignment(.center)
      }
    }
    .padding(.horizontal)
  }
}
