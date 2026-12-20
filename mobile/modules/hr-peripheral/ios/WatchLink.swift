import ExpoModulesCore
import HealthKit
import WatchConnectivity

/// Messages between the watch and the iPhone over the mirrored workout session.
/// Keep in sync with targets/watch/WorkoutManager.swift.
struct WatchMessage: Codable {
  /// heart rate in bpm (watch → iPhone)
  var hr: Int?
  /// command (iPhone → watch): "end"
  var cmd: String?
}

/// Installs the mirroring handler as early as possible: when a workout starts on the watch, iOS launches the
/// iPhone app in the background and hands over the mirrored session – possibly before any JS runs.
public class CompanionAppDelegate: BaseExpoAppDelegateSubscriber, ExpoAppDelegateSubscriberProtocol {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchLink.shared.install()
    return true
  }
}

/// iPhone side of the watch workout (Plan 11.2): receives the mirrored HKWorkoutSession and forwards each
/// heart rate natively to the Bluetooth heart-rate service, so it keeps flowing while the app is in the background.
final class WatchLink: NSObject, HKWorkoutSessionDelegate, WCSessionDelegate {
  static let shared = WatchLink()

  var emit: ((String, [String: Any]) -> Void)?

  private let store = HKHealthStore()
  private var session: HKWorkoutSession?
  private var installed = false
  private(set) var heartRate = 0
  /// The RowApp browser started this watch workout (so it also owns the end).
  private var startedByBrowser = false
  /// "start" was sent to the watch, the mirrored session has not arrived yet.
  private var startPending = false
  /// "end" arrived while the watch workout was still starting: end it as soon as it is mirrored.
  private var pendingEnd = false
  /// Ends a browser-started watch workout when the browser stays disconnected (tab closed, laptop asleep).
  private var orphanTimer: DispatchWorkItem?
  static let orphanTimeout: TimeInterval = 180

  var active: Bool { session != nil }

  func snapshot() -> [String: Any] {
    let wc = WCSession.isSupported() && WCSession.default.activationState == .activated ? WCSession.default : nil
    return [
      "available": HKHealthStore.isHealthDataAvailable(),
      "active": active,
      "bpm": heartRate,
      "paired": wc?.isPaired ?? false,
      "installed": wc?.isWatchAppInstalled ?? false,
      // Only the share status of workouts is visible to the app (read access stays private by design).
      "authorized": store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized,
    ]
  }

  /** "Connect Apple Watch": HealthKit access plus a fresh paired / installed check. */
  func connect() async throws {
    install()
    try await requestAuthorization()
    DispatchQueue.main.async { self.emitState() }
  }

  func install() {
    guard !installed, HKHealthStore.isHealthDataAvailable() else { return }
    installed = true
    // The RowApp browser starts the watch workout with the first strokes and ends it with the workout.
    HrPeripheral.shared.onCommand = { [weak self] cmd in self?.handle(cmd) }
    HrPeripheral.shared.onSubscriberCount = { [weak self] n in self?.subscribersChanged(n) }
    store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
      DispatchQueue.main.async { self?.attach(mirrored) }
    }
    // Only to learn whether a watch is paired and RowApp is installed on it.
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  /// Ask for HealthKit access (the iPhone app shares the watch workout) and start the workout on the watch.
  func startOnWatch() async throws {
    install()
    try await requestAuthorization()
    let c = HKWorkoutConfiguration()
    c.activityType = .rowing
    c.locationType = .indoor
    try await store.startWatchApp(toHandle: c)
  }

  private func handle(_ cmd: String) {
    switch cmd {
    case "start":
      pendingEnd = false
      guard !active, !startPending else { return }
      startedByBrowser = true
      startPending = true
      Task {
        do {
          try await self.startOnWatch()
          // The watch did not pick it up (e.g. out of range): allow the next "start".
          DispatchQueue.main.asyncAfter(deadline: .now() + 60) {
            if self.startPending && !self.active {
              self.startPending = false
              self.startedByBrowser = false
              self.pendingEnd = false
            }
          }
        } catch {
          DispatchQueue.main.async {
            self.startPending = false
            self.startedByBrowser = false
            self.emit?("onError", ["message": error.localizedDescription])
          }
        }
      }
    case "end":
      if active { endOnWatch() } else if startPending { pendingEnd = true }
    default:
      break
    }
  }

  /// Ask for HealthKit access while the app is in the foreground, so the browser can start the watch later.
  func requestAuthorization() async throws {
    let share: Set<HKSampleType> = [HKObjectType.workoutType()]
    let read: Set<HKObjectType> = [HKQuantityType(.heartRate), HKObjectType.workoutType()]
    try await store.requestAuthorization(toShare: share, read: read)
  }

  func endOnWatch() {
    guard let s = session, let data = try? JSONEncoder().encode(WatchMessage(cmd: "end")) else { return }
    Task { try? await s.sendToRemoteWorkoutSession(data: data) }
  }

  private func attach(_ mirrored: HKWorkoutSession) {
    session = mirrored
    mirrored.delegate = self
    heartRate = 0
    // Start broadcasting even if nobody pressed "Start" in the app.
    let ble = HrPeripheral.shared
    if !ble.isRunning { ble.start(name: HrPeripheral.defaultName) }
    startPending = false
    emitState()
    if pendingEnd {
      pendingEnd = false
      endOnWatch()
    }
  }

  private func subscribersChanged(_ count: Int) {
    orphanTimer?.cancel()
    orphanTimer = nil
    guard count == 0, active, startedByBrowser else { return }
    let work = DispatchWorkItem { [weak self] in
      guard let self, self.active, self.startedByBrowser else { return }
      self.endOnWatch()
    }
    orphanTimer = work
    DispatchQueue.main.asyncAfter(deadline: .now() + WatchLink.orphanTimeout, execute: work)
  }

  private func detach() {
    session = nil
    startedByBrowser = false
    startPending = false
    orphanTimer?.cancel()
    orphanTimer = nil
    heartRate = 0
    emitState()
  }

  private func emitState() { emit?("onWatch", snapshot()) }

  // MARK: HKWorkoutSessionDelegate

  func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    if toState == .ended || toState == .stopped {
      DispatchQueue.main.async { self.detach() }
    }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    DispatchQueue.main.async { self.emit?("onError", ["message": error.localizedDescription]) }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    DispatchQueue.main.async {
      for d in data {
        guard let m = try? JSONDecoder().decode(WatchMessage.self, from: d), let bpm = m.hr, bpm > 0 else { continue }
        self.heartRate = bpm
        HrPeripheral.shared.setHeartRate(bpm: bpm, rr: [])
        self.emitState()
      }
    }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
    DispatchQueue.main.async { self.detach() }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    DispatchQueue.main.async { self.emitState() }
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    DispatchQueue.main.async { self.emitState() }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    // The user switched to another watch: activate again for the new one.
    session.activate()
  }
}
