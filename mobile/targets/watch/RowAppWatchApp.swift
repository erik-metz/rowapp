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

struct ContentView: View {
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    ScrollView {
      VStack(spacing: 10) {
        if workout.running {
          HStack(alignment: .firstTextBaseline, spacing: 4) {
            Image(systemName: "heart.fill").foregroundStyle(.red)
            Text(workout.heartRate > 0 ? "\(workout.heartRate)" : "--")
              .font(.system(size: 52, weight: .bold, design: .rounded))
              .monospacedDigit()
            Text("bpm").foregroundStyle(.secondary)
          }
          if let start = workout.startDate {
            Text(timerInterval: start...Date.distantFuture, countsDown: false)
              .font(.title3.monospacedDigit())
          }
          Label(workout.phoneConnected ? "Sending to iPhone" : "iPhone not connected",
                systemImage: workout.phoneConnected ? "iphone.radiowaves.left.and.right" : "iphone.slash")
            .font(.footnote)
            .foregroundStyle(workout.phoneConnected ? .green : .orange)
          Button(role: .destructive) { workout.end() } label: {
            Text("End workout")
          }
        } else {
          Image(systemName: "figure.indoor.rowing").font(.largeTitle).foregroundStyle(.tint)
          Text("Indoor rowing").font(.headline)
          Text("Sends your heart rate to RowApp via your iPhone.")
            .font(.footnote).multilineTextAlignment(.center).foregroundStyle(.secondary)
          Button { Task { await workout.start() } } label: {
            Text("Start workout")
          }
          .tint(.accentColor)
        }
        if let error = workout.errorText {
          Text(error).font(.footnote).foregroundStyle(.orange)
        }
      }
      .padding(.horizontal)
    }
  }
}
