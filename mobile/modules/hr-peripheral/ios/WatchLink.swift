import ExpoModulesCore
import HealthKit
import WatchConnectivity

/// Messages between the watch and the iPhone over the mirrored workout session.
/// Keep in sync with targets/watch/WorkoutManager.swift.
struct WatchMessage: Codable {
  /// heart rate in bpm (watch → iPhone)
  var hr: Int?
  /// command (iPhone → watch): "start" (pulse → workout), "end" (end the workout), "stop" (end the pulse session)
  var cmd: String?
  /// with "end": "pulse" = go back to the pulse session after saving the workout (the phone is still connected)
  var then: String?
}

/// What the watch session is for (same as in targets/watch/WorkoutManager.swift). Watch apps only get a continuous
/// heart rate while a workout session runs, so both are HKWorkoutSessions:
/// - `pulse`: Connect in this app. Heart rate only, never saved to Apple Health; Stop ends it.
/// - `workout`: started and ended by the RowApp browser only, saved to Apple Health.
/// The mode travels in the configuration's location type, which is all `startWatchApp(toHandle:)` passes on.
enum WatchMode: String {
  case pulse, workout

  var configuration: HKWorkoutConfiguration {
    let c = HKWorkoutConfiguration()
    c.activityType = .rowing
    c.locationType = self == .workout ? .indoor : .unknown
    return c
  }

  init(_ c: HKWorkoutConfiguration) {
    self = c.locationType == .indoor ? .workout : .pulse
  }
}

/// Installs the mirroring handler as early as possible: when a workout starts on the watch, iOS launches the
/// iPhone app in the background and hands over the mirrored session – possibly before any JS runs.
public class CompanionAppDelegate: BaseExpoAppDelegateSubscriber, ExpoAppDelegateSubscriberProtocol {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchLink.shared.install()
    return true
  }
}

/// iPhone side of the watch session (Plan 11.2): receives the mirrored HKWorkoutSession and forwards each heart
/// rate natively to the Bluetooth heart-rate service, so it keeps flowing while the app is in the background.
///
/// Who does what:
/// - Connect (this app): pulse session on the watch, heart rate on the phone, the watch and the browser.
/// - Stop (this app): ends the pulse session. A running workout is left alone.
/// - Browser {"cmd":"start"}: workout on the watch (replaces the pulse session).
/// - Browser {"cmd":"end"}: ends and saves the workout; the watch goes back to the pulse session while Connect is on.
/// All state is changed on the main queue.
final class WatchLink: NSObject, HKWorkoutSessionDelegate, WCSessionDelegate {
  static let shared = WatchLink()

  var emit: ((String, [String: Any]) -> Void)?

  private let store = HKHealthStore()
  private var session: HKWorkoutSession?
  private var sessionMode: WatchMode?
  private var installed = false
  private(set) var heartRate = 0
  /// Connect was pressed and Stop not since.
  private var pulseWanted = false
  /// The watch was asked for this session and has not handed it over yet.
  private var pending: WatchMode?
  private var pendingSince = Date.distantPast
  /// Browser "end" while the workout was still starting: end it as soon as it is mirrored.
  private var endWhenAttached = false
  /// Browser "start" while the pulse session was still starting: switch as soon as it is mirrored.
  private var workoutWhenAttached = false
  private var orphanTimer: DispatchWorkItem?
  private let activity = HeartRateActivity()
  /// Without a connected browser (tab closed, laptop asleep, Stop in the app) the phone ends a workout after
  /// `workoutOrphanTimeout` (only the browser ends workouts, this is the safety net when it is gone) and the
  /// pulse session after `pulseOrphanTimeout` (so a forgotten Connect does not drain the watch).
  static let workoutOrphanTimeout: TimeInterval = 180
  static let pulseOrphanTimeout: TimeInterval = 20 * 60

  var active: Bool { session != nil }

  func snapshot() -> [String: Any] {
    let wc = WCSession.isSupported() && WCSession.default.activationState == .activated ? WCSession.default : nil
    return [
      "available": HKHealthStore.isHealthDataAvailable(),
      "active": active,
      "mode": sessionMode?.rawValue ?? "",
      "bpm": heartRate,
      "paired": wc?.isPaired ?? false,
      "installed": wc?.isWatchAppInstalled ?? false,
      // Only the share status of workouts is visible to the app (read access stays private by design).
      "authorized": store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized,
    ]
  }

  /// Connect: HealthKit access, then the pulse session on the watch (opens the RowApp watch app).
  func connect() async throws {
    install()
    try await requestAuthorization()
    let go: Bool = await MainActor.run {
      self.pulseWanted = true
      self.emitState()
      // No watch or no RowApp on it: the app shows why; startWatchApp would only fail with an unclear error.
      let wc = WCSession.default
      if WCSession.isSupported(), wc.activationState == .activated, !wc.isPaired || !wc.isWatchAppInstalled { return false }
      return true
    }
    if go {
      // Here the app is in the foreground for sure; attach() does it for sessions that arrive in the background.
      await MainActor.run { if self.pulseWanted { self.activity.start() } }
      try await launch(.pulse)
    }
  }

  /// Stop: end the pulse session. A workout keeps running until the browser ends it (or the safety net does).
  func disconnect() {
    pulseWanted = false
    workoutWhenAttached = false
    if sessionMode == .pulse, let s = session {
      send(WatchMessage(cmd: "stop"), to: s)
      s.stopActivity(with: Date())
    }
    // Also when the mirroring broke; the watch ignores it unless the pulse session runs.
    sendOverWatchConnectivity(["cmd": "stop"])
    // A pulse session still starting is ended in attach().
    endActivityIfIdle()
  }

  /// The Live Activity stays through pulse ↔ workout switches and short interruptions, and goes when nothing runs, is
  /// starting, or is wanted any more.
  private func endActivityIfIdle() {
    if session == nil, pending == nil, !pulseWanted { activity.end() }
  }

  private func received(bpm: Int) {
    heartRate = bpm
    HrPeripheral.shared.setHeartRate(bpm: bpm, rr: [])
    activity.update(bpm: bpm)
    emitState()
  }

  func install() {
    guard !installed, HKHealthStore.isHealthDataAvailable() else { return }
    installed = true
    HrPeripheral.shared.onCommand = { [weak self] cmd in self?.handle(cmd) }
    HrPeripheral.shared.onSubscriberCount = { [weak self] n in self?.subscribersChanged(n) }
    store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
      DispatchQueue.main.async { self?.attach(mirrored) }
    }
    // Paired / installed checks and the fallback channel for commands when the mirroring is broken.
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
    // A Live Activity left by an earlier process (app force-quit): remove it unless a session is handed over soon.
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { self.endActivityIfIdle() }
  }

  /// Ask for HealthKit access while the app is in the foreground, so the browser can start the watch later.
  func requestAuthorization() async throws {
    let share: Set<HKSampleType> = [HKObjectType.workoutType()]
    let read: Set<HKObjectType> = [HKQuantityType(.heartRate), HKObjectType.workoutType()]
    try await store.requestAuthorization(toShare: share, read: read)
  }

  /// Open the watch app with a session of this mode. Nothing happens while a session runs or is being started;
  /// a start the watch never picks up (out of range) is given up after 60 s.
  private func launch(_ mode: WatchMode) async throws {
    let go: Bool = await MainActor.run {
      if self.session != nil || self.pending != nil { return false }
      self.pending = mode
      self.pendingSince = Date()
      if mode == .workout { self.endWhenAttached = false }
      return true
    }
    guard go else { return }
    do {
      try await requestAuthorization()
      try await store.startWatchApp(toHandle: mode.configuration)
    } catch {
      await MainActor.run {
        if self.pending == mode { self.pending = nil }
        self.endActivityIfIdle()
      }
      throw error
    }
    expirePending()
  }

  private func expirePending() {
    let since = pendingSince
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) {
      // endWhenAttached stays: a very late workout after the browser's end still ends at once.
      if self.pendingSince == since, self.pending != nil, self.sessionMode != self.pending { self.pending = nil }
      self.endActivityIfIdle()
    }
  }

  /// Commands the RowApp browser writes to the companion service.
  private func handle(_ cmd: String) {
    switch cmd {
    case "start":
      if sessionMode == .workout || pending == .workout { return }
      if sessionMode == .pulse { switchToWorkout(); return }
      if pending == .pulse { workoutWhenAttached = true; return }
      Task {
        do {
          try await self.launch(.workout)
        } catch {
          DispatchQueue.main.async { self.emit?("onError", ["message": error.localizedDescription]) }
        }
      }
    case "end":
      workoutWhenAttached = false
      if sessionMode == .workout {
        endWorkout()
      } else {
        if pending == .workout { endWhenAttached = true }
        // Also when the mirroring broke during a workout; the watch ignores it unless a workout runs.
        sendOverWatchConnectivity(["cmd": "end"])
      }
    default:
      break
    }
  }

  /// Pulse → workout: the watch ends the pulse session and starts the workout. Over the mirrored session; if that
  /// message cannot be sent, by opening the watch app with the workout configuration (the watch switches as well).
  private func switchToWorkout() {
    guard let s = session, sessionMode == .pulse, let data = try? JSONEncoder().encode(WatchMessage(cmd: "start")) else { return }
    pending = .workout
    pendingSince = Date()
    endWhenAttached = false
    Task {
      do {
        try await s.sendToRemoteWorkoutSession(data: data)
      } catch {
        do {
          try await self.store.startWatchApp(toHandle: WatchMode.workout.configuration)
        } catch {
          DispatchQueue.main.async { self.emit?("onError", ["message": error.localizedDescription]) }
        }
      }
    }
    expirePending()
  }

  /// End and save the workout over every channel there is, so it ends even when one of them is broken. While Connect
  /// is on, the watch goes back to the pulse session afterwards, so the heart rate keeps flowing.
  private func endWorkout() {
    guard let s = session, sessionMode == .workout else { return }
    let then: String? = pulseWanted ? WatchMode.pulse.rawValue : nil
    send(WatchMessage(cmd: "end", then: then), to: s)
    // Stopping the mirrored session ends it on the watch even without the message, but the watch would not know
    // to go back to the pulse session: only when it should not.
    if then == nil { s.stopActivity(with: Date()) }
    var message: [String: Any] = ["cmd": "end"]
    if let then { message["then"] = then }
    sendOverWatchConnectivity(message)
  }

  private func send(_ message: WatchMessage, to s: HKWorkoutSession) {
    guard let data = try? JSONEncoder().encode(message) else { return }
    Task { try? await s.sendToRemoteWorkoutSession(data: data) }
  }

  /// Commands over WatchConnectivity: reaches the watch app also without mirroring; queued if not reachable.
  private func sendOverWatchConnectivity(_ command: [String: Any]) {
    guard WCSession.isSupported() else { return }
    let wc = WCSession.default
    guard wc.activationState == .activated, wc.isPaired, wc.isWatchAppInstalled else { return }
    // "at" lets the watch ignore a queued command that arrives after a newer session started.
    var message = command
    message["at"] = Date().timeIntervalSince1970
    if wc.isReachable {
      wc.sendMessage(message, replyHandler: nil) { _ in wc.transferUserInfo(message) }
    } else {
      wc.transferUserInfo(message)
    }
  }

  private func attach(_ mirrored: HKWorkoutSession) {
    // A session that already ended (e.g. handed over late) must not make the app look busy.
    guard mirrored.state != .ended, mirrored.state != .stopped else { return }
    let mode = WatchMode(mirrored.workoutConfiguration)
    session = mirrored
    sessionMode = mode
    mirrored.delegate = self
    heartRate = 0
    if pending == mode { pending = nil }
    activity.start()
    switch mode {
    case .workout:
      workoutWhenAttached = false
      if endWhenAttached {
        // The browser ended while the watch was still starting: end it now.
        endWhenAttached = false
        emitState()
        endWorkout()
        return
      }
    case .pulse:
      if !pulseWanted {
        // Stop while it was starting, or the watch went back to pulse although Stop was pressed meanwhile.
        emitState()
        disconnect()
        return
      }
      if workoutWhenAttached {
        workoutWhenAttached = false
        switchToWorkout()
      }
    }
    // iOS relaunched the app in the background for this session: broadcast again so the browser can reconnect,
    // but never against a Stop in the app.
    let ble = HrPeripheral.shared
    if !ble.isRunning && !ble.stoppedByUser { ble.start(name: HrPeripheral.defaultName) }
    emitState()
    subscribersChanged(ble.subscriberCount)
  }

  private func subscribersChanged(_ count: Int) {
    orphanTimer?.cancel()
    orphanTimer = nil
    guard count == 0, let mode = sessionMode else { return }
    let work = DispatchWorkItem { [weak self] in
      guard let self, self.sessionMode == mode else { return }
      switch mode {
      case .workout:
        self.endWorkout()
      case .pulse:
        // Like Stop in the app: the screen goes back to Connect.
        HrPeripheral.shared.stop()
        self.disconnect()
      }
    }
    orphanTimer = work
    let timeout = mode == .workout ? WatchLink.workoutOrphanTimeout : WatchLink.pulseOrphanTimeout
    DispatchQueue.main.asyncAfter(deadline: .now() + timeout, execute: work)
  }

  private func detach() {
    session = nil
    sessionMode = nil
    orphanTimer?.cancel()
    orphanTimer = nil
    heartRate = 0
    endActivityIfIdle()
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
        self.received(bpm: bpm)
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

  /// Heart rate over WatchConnectivity: the watch's fallback when the mirrored session cannot carry it.
  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    guard let bpm = message["hr"] as? Int, bpm > 0 else { return }
    if let at = message["at"] as? TimeInterval, Date().timeIntervalSince1970 - at > 10 { return }
    DispatchQueue.main.async {
      // only while a watch session runs or Connect is on, so a late message cannot bring back a stopped strap
      guard self.session != nil || self.pulseWanted || self.pending != nil else { return }
      self.received(bpm: bpm)
    }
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
