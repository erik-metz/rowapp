import ExpoModulesCore
import HealthKit
import WatchConnectivity

/// What the watch should do. Sent whole with every contact, never as single commands: a lost message is made up for by
/// the next one, and applying the same state twice does nothing.
/// Keep in sync with targets/watch/WorkoutManager.swift.
struct CompanionState: Codable, Equatable {
  /// Connect is on: keep the heart rate running.
  var on = false
  /// The browser's workout: start and end (seconds since 1970). `start` identifies it.
  var start: Double?
  var end: Double?
  /// The browser's test mode: show it like a workout, but save nothing.
  var test = false
  /// When this state was set; an older one never replaces a newer one.
  var at: Double = 0
  /// Distance of the ended workout, for Apple Health: [seconds since `start`, metres so far]; and its average watts.
  var track: [[Double]]?
  var watts: Double?

  var recording: Bool { start != nil && end == nil }
}

/// Both directions, over the mirrored session and over WatchConnectivity.
/// Keep in sync with targets/watch/WorkoutManager.swift.
struct WatchMessage: Codable {
  /// watch → iPhone: heart rate in bpm and when it was measured
  var hr: Int?
  var at: Double?
  /// watch → iPhone: `start` of the workout being recorded, and the build of the watch app
  var rec: Double?
  var build: String?
  /// iPhone → watch
  var state: CompanionState?

  static func decode(_ info: [String: Any]) -> WatchMessage? {
    (info["m"] as? Data).flatMap { try? JSONDecoder().decode(WatchMessage.self, from: $0) }
  }
  var data: Data? { try? JSONEncoder().encode(self) }

  /// The state for the watch: the distance goes along only once the workout has ended.
  init(sending s: CompanionState) {
    var s = s
    if s.recording { s.track = nil }
    state = s
  }
}

/// Installs the handlers as early as possible: iOS launches the app in the background when the watch hands over its
/// session or sends a heart rate – possibly before any JS runs.
public class CompanionAppDelegate: BaseExpoAppDelegateSubscriber, ExpoAppDelegateSubscriberProtocol {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchLink.shared.install()
    return true
  }

  public func applicationDidBecomeActive(_ application: UIApplication) {
    WatchLink.shared.becameActive()
  }
}

/// iPhone side of the watch (Plan 11.2): receives the heart rate over two channels – the mirrored HKWorkoutSession and
/// WatchConnectivity messages, which also wake the app in the background – and forwards it natively to the Bluetooth
/// heart-rate service.
///
/// Who does what:
/// - Connect (this app) opens the watch app, whose session then runs until Stop.
/// - Stop (this app) ends it. A running workout goes on until the browser ends it.
/// - Browser {"cmd":"start"} / {"cmd":"end"} mark the span of the session that is saved as a workout, so nothing
///   has to be started on the watch while the iPhone is locked (iOS allows that only in the foreground).
/// - The end of a workout also ends everything else, like Stop: the watch saves, then closes its app; the Live Activity
///   and the broadcast end here. Not after the test mode: the rower usually goes on to a workout.
/// All state is changed on the main queue.
final class WatchLink: NSObject, HKWorkoutSessionDelegate, WCSessionDelegate {
  static let shared = WatchLink()

  var emit: ((String, [String: Any]) -> Void)?

  private let store = HKHealthStore()
  private var session: HKWorkoutSession?
  private var installed = false
  private var state = CompanionState()
  private var heartRate = 0
  private var heartRateAt = Date.distantPast
  private var lastContact = Date.distantPast
  private var contactSaved = Date.distantPast
  private var watchRecording: Double?
  private var watchBuild: String?
  private var launching = false
  /// Since when no browser is connected; nil while one is.
  private var aloneSince: Date? = Date()
  private var orphanTimer: DispatchWorkItem?
  /// Heart rates received per channel, for the browser's test mode.
  private var viaMirror = 0, viaMessage = 0
  private let activity = HeartRateActivity()

  /// An older heart rate is not shown any more.
  static let freshFor: TimeInterval = 20
  /// Without a connected browser (tab closed, laptop asleep, Stop in the app) a workout ends after
  /// `workoutOrphanTimeout` (only the browser ends workouts, this is the safety net when it is gone) and the heart
  /// rate after `pulseOrphanTimeout` (so a forgotten Connect does not drain the watch).
  static let workoutOrphanTimeout: TimeInterval = 180
  static let pulseOrphanTimeout: TimeInterval = 20 * 60
  /// A Connect left over from an earlier process is only taken up again when the watch was heard this recently.
  static let resumeWindow: TimeInterval = 10 * 60
  private static let stateKey = "companion.state", contactKey = "companion.contact"

  /// The watch provides the heart rate (or should): values from JS are ignored.
  var active: Bool { state.on || state.recording }
  private var fresh: Bool { heartRate > 0 && Date().timeIntervalSince(heartRateAt) < Self.freshFor }
  private var watchSilent: TimeInterval { Date().timeIntervalSince(lastContact) }

  func snapshot() -> [String: Any] {
    let wc = WCSession.isSupported() && WCSession.default.activationState == .activated ? WCSession.default : nil
    return [
      "available": HKHealthStore.isHealthDataAvailable(),
      "active": active,
      "mode": state.recording ? "workout" : state.on ? "pulse" : "",
      "bpm": fresh ? heartRate : 0,
      "paired": wc?.isPaired ?? false,
      "installed": wc?.isWatchAppInstalled ?? false,
      // Only the share status of workouts is visible to the app (read access stays private by design).
      "authorized": store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized,
    ]
  }

  /// For the browser's test mode (read over Bluetooth, see `companionStatus`). Short keys: it has to stay small.
  func status() -> Data {
    let wc = WCSession.default
    let up = WCSession.isSupported() && wc.activationState == .activated
    var s: [String: Any] = [
      "v": 1,
      "build": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "",
      "on": state.on,
      "fg": UIApplication.shared.applicationState == .active,
      "paired": up && wc.isPaired,
      "installed": up && wc.isWatchAppInstalled,
      "bpm": fresh ? heartRate : 0,
      "mirror": viaMirror,
      "wc": viaMessage,
      // the watch follows the browser's start
      "rec": state.recording && watchRecording == state.start,
    ]
    if let b = watchBuild { s["watch"] = b }
    // seconds since the watch was heard / since its last heart rate was measured
    if lastContact > .distantPast { s["seen"] = Int(watchSilent) }
    if heartRateAt > .distantPast { s["age"] = Int(Date().timeIntervalSince(heartRateAt)) }
    return (try? JSONSerialization.data(withJSONObject: s)) ?? Data()
  }

  // MARK: Setup

  func install() {
    guard !installed, HKHealthStore.isHealthDataAvailable() else { return }
    installed = true
    HrPeripheral.shared.onCommand = { [weak self] c in self?.handle(c) }
    HrPeripheral.shared.onSubscriberCount = { [weak self] n in self?.subscribersChanged(n) }
    HrPeripheral.shared.status = { [weak self] in self?.status() ?? Data() }
    store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
      DispatchQueue.main.async { self?.attach(mirrored) }
    }
    restore()
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
    // A Live Activity left by an earlier process (app force-quit): remove it unless the watch is still at work.
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { self.updateActivity() }
  }

  /// iOS ended the app and launched it again in the middle: go on broadcasting where it was.
  private func restore() {
    let d = UserDefaults.standard
    guard let data = d.data(forKey: Self.stateKey), let s = try? JSONDecoder().decode(CompanionState.self, from: data) else { return }
    state = s
    let heard = max(d.double(forKey: Self.contactKey), s.at)
    if Date().timeIntervalSince1970 - heard > Self.resumeWindow {
      change { $0 = CompanionState() }
    } else if s.on {
      HrPeripheral.shared.start(name: HrPeripheral.defaultName)
    }
    if active { scheduleOrphanCheck() }
  }

  /// Ask for HealthKit access while the app is in the foreground.
  func requestAuthorization() async throws {
    let read: Set<HKObjectType> = [HKQuantityType(.heartRate), HKObjectType.workoutType()]
    try await store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: read)
  }

  // MARK: Connect / Stop

  /// Connect: HealthKit access, then the heart rate on the watch (opens the RowApp watch app).
  func connect() async throws {
    install()
    try await requestAuthorization()
    let go: Bool = await MainActor.run {
      self.aloneSince = HrPeripheral.shared.subscriberCount > 0 ? nil : Date()
      self.change { $0.on = true }
      self.scheduleOrphanCheck()
      // No watch: the app shows why; startWatchApp would only fail with an unclear error. ("Not installed" can be wrong.)
      let wc = WCSession.default
      if WCSession.isSupported(), wc.activationState == .activated, !wc.isPaired { return false }
      self.updateActivity()
      return true
    }
    guard go else { return }
    do { try await openWatchApp() } catch {
      // the app says how to install it
      if WCSession.isSupported(), WCSession.default.activationState == .activated, !WCSession.default.isWatchAppInstalled { return }
      throw error
    }
  }

  /// Stop: end the heart rate. A workout keeps running until the browser ends it (or the safety net does).
  func disconnect() {
    change { $0.on = false }
    // Also ends the session on the watch when its app does not answer; never during a workout.
    if !state.recording, !justEnded { session?.stopActivity(with: Date()) }
    updateActivity()
  }

  /// The watch may still be saving the workout. It ends its session itself then; ending it from here could be faster than
  /// the message with the end and the distance.
  private var justEnded: Bool { state.end.map { Date().timeIntervalSince1970 - $0 < 60 } ?? false }

  /// The workout is over: the watch saves it and ends its session (`on` is false), nothing is left on either screen.
  private func finishWorkout(at end: Double, watts: Double? = nil) {
    let all = !state.test
    change { $0.end = end; $0.watts = watts; if all { $0.on = false } }
    guard all else { return }
    updateActivity()
    // a moment later, so the browser still gets the answer to its "end"
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
      if !self.active { HrPeripheral.shared.stop() }
    }
  }

  /// Opening the watch app is only possible while this app is in the foreground.
  private func openWatchApp() async throws {
    let go: Bool = await MainActor.run {
      guard !self.launching, self.watchSilent > 5, UIApplication.shared.applicationState != .background else { return false }
      self.launching = true
      return true
    }
    guard go else { return }
    let c = HKWorkoutConfiguration()
    c.activityType = .rowing
    c.locationType = .indoor
    defer { DispatchQueue.main.async { self.launching = false } }
    try await store.startWatchApp(toHandle: c)
  }

  /// Back in the foreground: if the watch should send the heart rate but is silent, open its app again.
  func becameActive() {
    guard active, watchSilent > Self.freshFor else { return }
    Task { try? await self.openWatchApp() }
  }

  // MARK: Browser

  /// Commands the RowApp browser writes to the companion service.
  private func handle(_ c: BrowserCommand) {
    let now = Date().timeIntervalSince1970, test = c.test
    switch c.cmd {
    case "start":
      // Already recording: the browser repeats itself. A real workout replaces one of the test mode.
      if state.recording, !state.test || test { return }
      change { $0.start = now; $0.end = nil; $0.test = test; $0.track = nil; $0.watts = nil }
    case "end" where state.recording:
      if let m = c.metres { addDistance(m, at: now, always: true) }
      finishWorkout(at: now, watts: c.watts)
    default: // "ping" wakes the app; unknown commands are ignored
      if let m = c.metres { addDistance(m, at: now) }
      checkOrphans()
    }
  }

  /// Every ping says how far the rower is; a point every 20 s is enough. Kept for a relaunch, sent with the end.
  private func addDistance(_ metres: Double, at now: Double, always: Bool = false) {
    guard state.recording, !state.test, let start = state.start, metres.isFinite, metres >= 0 else { return }
    let last = state.track?.last ?? [0, 0]
    guard metres > last[1], now - start > last[0], always || now - start - last[0] >= 20 else { return }
    state.track = (state.track ?? []) + [[now - start, metres]]
    UserDefaults.standard.set(try? JSONEncoder().encode(state), forKey: Self.stateKey)
  }

  private func subscribersChanged(_ count: Int) {
    if count > 0 { aloneSince = nil } else if aloneSince == nil { aloneSince = Date() }
    scheduleOrphanCheck()
  }

  private func scheduleOrphanCheck() {
    orphanTimer?.cancel()
    orphanTimer = nil
    guard let since = aloneSince, active else { return }
    let timeout = state.recording ? Self.workoutOrphanTimeout : Self.pulseOrphanTimeout
    let work = DispatchWorkItem { [weak self] in self?.checkOrphans() }
    orphanTimer = work
    DispatchQueue.main.asyncAfter(deadline: .now() + max(1, since.addingTimeInterval(timeout + 1).timeIntervalSinceNow), execute: work)
  }

  /// Timers stand still while iOS has suspended the app, so every message from the watch looks here as well.
  private func checkOrphans() {
    guard let since = aloneSince else { return }
    let alone = Date().timeIntervalSince(since)
    if state.recording {
      guard alone > Self.workoutOrphanTimeout else { return }
      finishWorkout(at: max(since.timeIntervalSince1970, state.start ?? 0))
      scheduleOrphanCheck()
    } else if state.on, alone > Self.pulseOrphanTimeout {
      // Like Stop in the app: the screen goes back to Connect.
      HrPeripheral.shared.stop()
      disconnect()
    }
  }

  // MARK: Watch

  /// Change what the watch should do, keep it for a relaunch, and tell the watch over every channel. What does not
  /// arrive is made up for with the next heart rate.
  private func change(_ edit: (inout CompanionState) -> Void) {
    edit(&state)
    state.at = max(Date().timeIntervalSince1970, state.at + 0.001)
    UserDefaults.standard.set(try? JSONEncoder().encode(state), forKey: Self.stateKey)
    guard let data = WatchMessage(sending: state).data else { return }
    if let s = session { Task { try? await s.sendToRemoteWorkoutSession(data: data) } }
    let wc = WCSession.default
    if WCSession.isSupported(), wc.activationState == .activated, wc.isPaired, wc.isWatchAppInstalled {
      if wc.isReachable { wc.sendMessage(["m": data], replyHandler: nil, errorHandler: { _ in }) }
      try? wc.updateApplicationContext(["m": data])
    }
    emitState()
  }

  private func received(_ m: WatchMessage) {
    lastContact = Date()
    if lastContact.timeIntervalSince(contactSaved) > 30 {
      contactSaved = lastContact
      UserDefaults.standard.set(lastContact.timeIntervalSince1970, forKey: Self.contactKey)
    }
    watchRecording = m.rec
    if let b = m.build { watchBuild = b }
    checkOrphans()
    guard active, let bpm = m.hr, bpm > 0 else { return }
    let at = Date(timeIntervalSince1970: m.at ?? lastContact.timeIntervalSince1970)
    // both channels carry the same values
    guard at > heartRateAt, lastContact.timeIntervalSince(at) < Self.freshFor else { return }
    heartRate = bpm
    heartRateAt = at
    let ble = HrPeripheral.shared
    if state.on, !ble.isRunning { ble.start(name: HrPeripheral.defaultName) }
    ble.setHeartRate(bpm: bpm, rr: [])
    activity.start()
    activity.update(bpm: bpm)
    emitState()
  }

  /// The watch handed over its session. The heart rate does not depend on it: it is the second channel, and iOS gives
  /// the app a moment in the background to start the Live Activity.
  private func attach(_ mirrored: HKWorkoutSession) {
    guard mirrored.state != .ended, mirrored.state != .stopped else { return }
    session = mirrored
    mirrored.delegate = self
    guard active else { // Stop was pressed while the watch was starting, or the workout has just ended
      answer(mirrored)
      return disconnect()
    }
    updateActivity()
    answer(mirrored)
    emitState()
  }

  private func answer(_ s: HKWorkoutSession) {
    guard let data = WatchMessage(sending: state).data else { return }
    Task { try? await s.sendToRemoteWorkoutSession(data: data) }
  }

  private func updateActivity() {
    if active { activity.start() } else { activity.end() }
  }

  private func emitState() { emit?("onWatch", snapshot()) }

  // MARK: HKWorkoutSessionDelegate

  func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    guard toState == .ended || toState == .stopped else { return }
    DispatchQueue.main.async { if self.session === workoutSession { self.session = nil } }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    NSLog("RowApp: mirrored session: %@", error.localizedDescription)
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    DispatchQueue.main.async {
      for d in data {
        guard let m = try? JSONDecoder().decode(WatchMessage.self, from: d) else { continue }
        self.viaMirror += 1
        self.received(m)
      }
      self.answer(workoutSession)
    }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
    // the watch hands it over again; WatchConnectivity carries the heart rate meanwhile
    DispatchQueue.main.async { if self.session === workoutSession { self.session = nil } }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    DispatchQueue.main.async { self.emitState() }
  }

  /// A message from the watch; iOS wakes (or launches) the app for it. The answer is the state the watch should have.
  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    DispatchQueue.main.async {
      if let m = WatchMessage.decode(message) {
        self.viaMessage += 1
        self.received(m)
      }
      replyHandler(WatchMessage(sending: self.state).data.map { ["m": $0] } ?? [:])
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
