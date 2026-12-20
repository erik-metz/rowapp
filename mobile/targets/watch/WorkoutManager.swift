import Foundation
import HealthKit
import WatchConnectivity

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
///
/// The watch has no end button, so every way the iPhone can end the workout is handled here:
/// - the mirrored session is stopped or ended from the iPhone (state `.stopped` / `.ended`),
/// - an "end" message over the mirrored session,
/// - an "end" message over WatchConnectivity (also when mirroring never came up or broke),
/// - safety net: the workout ends itself when the iPhone stays unreachable for `orphanTimeout`.
@MainActor
final class WorkoutManager: NSObject, ObservableObject {
  static let shared = WorkoutManager()

  let store = HKHealthStore()
  @Published private(set) var running = false
  @Published private(set) var heartRate: Int = 0
  @Published private(set) var startDate: Date?
  @Published private(set) var phoneConnected = false
  /// When the last workout ended (shown briefly instead of the idle screen).
  @Published private(set) var finishedAt: Date?
  @Published var errorText: String?

  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?
  private var ending = false
  private var orphanTimer: Task<Void, Never>?
  /// Ends the workout when the iPhone (and with it the browser) stays unreachable this long.
  static let orphanTimeout: Duration = .seconds(300)

  override init() {
    super.init()
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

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
      ending = false
      finishedAt = nil
      let now = Date()
      s.startActivity(with: now)
      try await b.beginCollection(at: now)
      startDate = now
      running = true
      errorText = nil
      do {
        try await s.startMirroringToCompanionDevice()
        setPhoneConnected(true)
      } catch {
        // The workout still runs on the watch; the heart rate just doesn't reach the iPhone.
        setPhoneConnected(false)
        errorText = error.localizedDescription
      }
    } catch {
      errorText = error.localizedDescription
      // Do not leave a half-started session running (it would keep the watch in workout mode).
      session?.end()
      reset()
    }
  }

  /// End and save the workout. Safe to call repeatedly and from any end path.
  func end() {
    guard let s = session, !ending else { return }
    ending = true
    switch s.state {
    case .ended:
      Task { await finish(at: Date()) }
    default:
      s.end()
    }
  }

  private func finish(at date: Date) async {
    guard let b = builder else { return reset() }
    builder = nil  // finish only once, even if .ended arrives twice
    do {
      try await b.endCollection(at: date)
      _ = try await b.finishWorkout()
    } catch {
      errorText = error.localizedDescription
    }
    reset()
    finishedAt = Date()
  }

  private func reset() {
    session = nil
    builder = nil
    running = false
    ending = false
    setPhoneConnected(false)
    orphanTimer?.cancel()
    orphanTimer = nil
    startDate = nil
    heartRate = 0
  }

  /// Track the link to the iPhone and arm the safety end while it is gone.
  private func setPhoneConnected(_ connected: Bool) {
    phoneConnected = connected
    orphanTimer?.cancel()
    orphanTimer = nil
    guard !connected, running else { return }
    orphanTimer = Task { [weak self] in
      try? await Task.sleep(for: WorkoutManager.orphanTimeout)
      guard !Task.isCancelled, let self, self.running, !self.phoneConnected else { return }
      self.end()
    }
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

  /// "end" over WatchConnectivity. `at` is when the iPhone sent it: a queued message from an earlier
  /// workout must not end the current one.
  fileprivate func receivedCommand(_ info: [String: Any]) {
    guard info["cmd"] as? String == "end", running else { return }
    if let at = info["at"] as? TimeInterval, let start = startDate, Date(timeIntervalSince1970: at) < start { return }
    end()
  }

  fileprivate func stateChanged(_ state: HKWorkoutSessionState, date: Date) {
    switch state {
    case .stopped:
      // The iPhone stopped the mirrored session: end it here so the workout is saved.
      ending = false
      end()
    case .ended:
      Task { await finish(at: date) }
    default:
      break
    }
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
    Task { @MainActor in self.setPhoneConnected(false) }
  }
}

extension WorkoutManager: HKLiveWorkoutBuilderDelegate {
  nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
    Task { @MainActor in self.collected(collectedTypes) }
  }

  nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
}

extension WorkoutManager: WCSessionDelegate {
  nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}

  nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    Task { @MainActor in self.receivedCommand(message) }
  }

  nonisolated func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    Task { @MainActor in self.receivedCommand(userInfo) }
  }
}
