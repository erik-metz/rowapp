import Foundation
import HealthKit

/// Messages between the watch and the iPhone over the mirrored workout session.
/// Keep in sync with modules/hr-peripheral/ios/WatchLink.swift.
struct WatchMessage: Codable {
  /// heart rate in bpm (watch → iPhone)
  var hr: Int?
  /// command (iPhone → watch): "end"
  var cmd: String?
}

/// Runs the indoor rowing workout on the watch: heart rate from the watch sensor, mirrored to the iPhone,
/// which forwards it to the RowApp browser as a Bluetooth heart-rate strap. Saved to Apple Health at the end.
@MainActor
final class WorkoutManager: NSObject, ObservableObject {
  static let shared = WorkoutManager()

  let store = HKHealthStore()
  @Published private(set) var running = false
  @Published private(set) var heartRate: Int = 0
  @Published private(set) var startDate: Date?
  @Published private(set) var phoneConnected = false
  @Published var errorText: String?

  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?

  nonisolated static func configuration() -> HKWorkoutConfiguration {
    let c = HKWorkoutConfiguration()
    c.activityType = .rowing
    c.locationType = .indoor
    return c
  }

  func requestAuthorization() async {
    var share: Set<HKSampleType> = [HKObjectType.workoutType(), HKQuantityType(.activeEnergyBurned)]
    // Rowing distance exists from watchOS 11; on watchOS 10 the workout is saved without it.
    if #available(watchOS 11.0, *) { share.insert(HKQuantityType(.distanceRowing)) }
    let read: Set<HKObjectType> = [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned), HKObjectType.workoutType()]
    do {
      try await store.requestAuthorization(toShare: share, read: read)
    } catch {
      errorText = error.localizedDescription
    }
  }

  func start(configuration: HKWorkoutConfiguration = WorkoutManager.configuration()) async {
    guard session == nil else { return }
    await requestAuthorization()
    do {
      let s = try HKWorkoutSession(healthStore: store, configuration: configuration)
      let b = s.associatedWorkoutBuilder()
      b.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: configuration)
      s.delegate = self
      b.delegate = self
      session = s
      builder = b
      let now = Date()
      s.startActivity(with: now)
      try await b.beginCollection(at: now)
      startDate = now
      running = true
      errorText = nil
      do {
        try await s.startMirroringToCompanionDevice()
        phoneConnected = true
      } catch {
        // The workout still runs on the watch; the heart rate just doesn't reach the iPhone.
        phoneConnected = false
        errorText = error.localizedDescription
      }
    } catch {
      errorText = error.localizedDescription
      reset()
    }
  }

  func end() {
    session?.end()
  }

  private func finish(at date: Date) async {
    guard let b = builder else { return reset() }
    do {
      try await b.endCollection(at: date)
      _ = try await b.finishWorkout()
    } catch {
      errorText = error.localizedDescription
    }
    reset()
  }

  private func reset() {
    session = nil
    builder = nil
    running = false
    phoneConnected = false
    startDate = nil
    heartRate = 0
  }

  private func send(_ message: WatchMessage) {
    guard let s = session, let data = try? JSONEncoder().encode(message) else { return }
    Task {
      do { try await s.sendToRemoteWorkoutSession(data: data) } catch { /* phone not reachable right now */ }
    }
  }

  fileprivate func collected(_ types: Set<HKSampleType>) {
    let hrType = HKQuantityType(.heartRate)
    guard types.contains(hrType), let q = builder?.statistics(for: hrType)?.mostRecentQuantity() else { return }
    let bpm = Int(q.doubleValue(for: HKUnit.count().unitDivided(by: .minute())).rounded())
    heartRate = bpm
    send(WatchMessage(hr: bpm))
  }

  fileprivate func received(_ data: [Data]) {
    for d in data {
      guard let m = try? JSONDecoder().decode(WatchMessage.self, from: d) else { continue }
      if m.cmd == "end" { end() }
    }
  }

  fileprivate func stateChanged(_ state: HKWorkoutSessionState, date: Date) {
    if state == .ended { Task { await finish(at: date) } }
  }
}

extension WorkoutManager: HKWorkoutSessionDelegate {
  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    Task { @MainActor in self.stateChanged(toState, date: date) }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    Task { @MainActor in self.errorText = error.localizedDescription }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    Task { @MainActor in self.received(data) }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
    Task { @MainActor in self.phoneConnected = false }
  }
}

extension WorkoutManager: HKLiveWorkoutBuilderDelegate {
  nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
    Task { @MainActor in self.collected(collectedTypes) }
  }

  nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
}
