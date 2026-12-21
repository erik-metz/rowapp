import HealthKit
import SwiftUI
import WatchKit

/// Lets the iPhone start the workout on the watch (HKHealthStore.startWatchApp on the phone).
final class AppDelegate: NSObject, WKApplicationDelegate {
  func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
    Task { @MainActor in await WorkoutManager.shared.start(configuration: workoutConfiguration) }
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
        HStack(alignment: .firstTextBaseline, spacing: 4) {
          Image(systemName: "heart.fill").foregroundStyle(.red)
          Text(workout.heartRate > 0 ? "\(workout.heartRate)" : "--")
            .font(.system(size: 52, weight: .bold, design: .rounded))
            .monospacedDigit()
          Text("bpm").foregroundStyle(.secondary)
        }
        if workout.mode == .workout, let start = workout.startDate {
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
