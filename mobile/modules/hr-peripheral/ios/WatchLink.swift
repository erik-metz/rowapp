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

  /// Start the workout on the watch: Connect in the phone app, or the browser's first strokes (`byBrowser`).
  /// Both go through here, so the start is always tracked as pending until the watch hands over the mirrored
  /// session; a Stop or "end" in that window ends the workout as soon as it arrives (see `attach`).
  func startOnWatch(byBrowser: Bool = false) async throws {
    install()
    let proceed: Bool = await MainActor.run {
      if self.active || self.startPending { return false }
      self.pendingEnd = false
      self.startPending = true
      self.startedByBrowser = byBrowser
      return true
    }
    guard proceed else { return }
    do {
      try await requestAuthorization()
      let c = HKWorkoutConfiguration()
      c.activityType = .rowing
      c.locationType = .indoor
      try await store.startWatchApp(toHandle: c)
    } catch {
      await MainActor.run {
        self.startPending = false
        self.startedByBrowser = false
      }
      throw error
    }
    // The watch did not pick it up (e.g. out of range): allow the next start. A pending end stays set, so a
    // very late hand-over after Stop still ends at once; the next start clears it.
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) {
      if self.startPending && !self.active {
        self.startPending = false
        self.startedByBrowser = false
      }
    }
  }

  private func handle(_ cmd: String) {
    switch cmd {
    case "start":
      // Already running (e.g. started by Connect) or starting: nothing to do.
      Task {
        do {
          try await self.startOnWatch(byBrowser: true)
        } catch {
          DispatchQueue.main.async { self.emit?("onError", ["message": error.localizedDescription]) }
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

  /// End the watch workout over every channel there is, so it ends even when one of them is broken:
  /// stop the mirrored session (the watch ends and saves it), an "end" message over the mirrored session,
  /// and an "end" over WatchConnectivity (reaches the watch app also without mirroring; queued if not reachable).
  func endOnWatch() {
    if startPending && !active { pendingEnd = true }
    if let s = session {
      s.stopActivity(with: Date())
      if let data = try? JSONEncoder().encode(WatchMessage(cmd: "end")) {
        Task { try? await s.sendToRemoteWorkoutSession(data: data) }
      }
    }
    sendEndOverWatchConnectivity()
  }

  private func sendEndOverWatchConnectivity() {
    guard WCSession.isSupported() else { return }
    let wc = WCSession.default
    guard wc.activationState == .activated, wc.isPaired, wc.isWatchAppInstalled else { return }
    // "at" lets the watch ignore a queued end that arrives after a newer workout started.
    let message: [String: Any] = ["cmd": "end", "at": Date().timeIntervalSince1970]
    if wc.isReachable {
      wc.sendMessage(message, replyHandler: nil) { _ in wc.transferUserInfo(message) }
    } else {
      wc.transferUserInfo(message)
    }
  }

  /// "Stop" in the phone app: end the watch workout, also one that is still starting (it is ended as soon as
  /// the watch hands it over, without broadcasting again).
  func stopAll() {
    endOnWatch()
    startedByBrowser = false
    emitState()
  }

  private func attach(_ mirrored: HKWorkoutSession) {
    // A session that already ended (e.g. handed over late) must not make the app look busy.
    guard mirrored.state != .ended, mirrored.state != .stopped else { return }
    session = mirrored
    mirrored.delegate = self
    heartRate = 0
    startPending = false
    if pendingEnd {
      // Stop / "end" came while the watch was still starting: end it now and do not broadcast again.
      pendingEnd = false
      emitState()
      endOnWatch()
      return
    }
    // Broadcast even if the app was not opened (the watch workout launched it in the background).
    let ble = HrPeripheral.shared
    if !ble.isRunning { ble.start(name: HrPeripheral.defaultName) }
    emitState()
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
      DispatchQueue.main.async { if self.session === workoutSession { self.detach() } }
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
    DispatchQueue.main.async { if self.session === workoutSession { self.detach() } }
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
