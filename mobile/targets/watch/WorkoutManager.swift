import Foundation
import HealthKit
import WatchConnectivity

/// Messages between the watch and the iPhone over the mirrored workout session.
/// Keep in sync with modules/hr-peripheral/ios/WatchLink.swift.
struct WatchMessage: Codable {
  /// heart rate in bpm (watch → iPhone)
  var hr: Int?
  /// command (iPhone → watch): "start" (pulse → workout), "end" (end the workout), "stop" (end the pulse session)
  var cmd: String?
  /// with "end": "pulse" = go back to the pulse session after saving the workout (the phone is still connected)
  var then: String?
}

/// What the watch session is for. Watch apps only get a continuous heart rate while a workout session runs, so
/// both are HKWorkoutSessions:
/// - `pulse`: Connect in the phone app. Heart rate only, never saved to Apple Health.
/// - `workout`: started by the RowApp browser (first strokes), saved to Apple Health when the browser ends it.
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

/// Runs the watch session: heart rate from the watch sensor, mirrored to the iPhone, which forwards it to the
/// RowApp browser as a Bluetooth heart-rate strap.
///
/// The watch has no buttons for any of it. Only the browser starts and ends workouts (via the iPhone); the phone's
/// Connect / Stop only start and stop the pulse session. Every way a command can arrive is handled here:
/// - the iPhone starts the watch app with a configuration (`start(configuration:)`; workout while pulse runs = switch),
/// - the mirrored session is stopped or ended from the iPhone (state `.stopped` / `.ended`),
/// - messages over the mirrored session and over WatchConnectivity (also when mirroring never came up or broke),
/// - safety net: the session ends itself when the iPhone stays unreachable for `orphanTimeout`.
@MainActor
final class WorkoutManager: NSObject, ObservableObject {
  static let shared = WorkoutManager()

  let store = HKHealthStore()
  @Published private(set) var mode: WatchMode?
  @Published private(set) var heartRate: Int = 0
  @Published private(set) var startDate: Date?
  @Published private(set) var phoneConnected = false
  @Published var errorText: String?

  var running: Bool { mode != nil }

  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?
  private var ending = false
  private var starting = false
  /// Started once the current session has ended: pulse → workout (browser start), workout → pulse (browser end
  /// while the phone stays connected).
  private var next: WatchMode?
  private var orphanTimer: Task<Void, Never>?
  /// Ends the session when the iPhone (and with it the browser) stays unreachable this long.
  static let orphanTimeout: Duration = .seconds(300)

  override init() {
    super.init()
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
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

  /// The iPhone started the watch app with this configuration.
  func start(configuration: HKWorkoutConfiguration) async {
    await start(WatchMode(configuration))
  }

  func start(_ wanted: WatchMode) async {
    if let current = mode {
      // Browser start while the pulse session runs: replace it with the workout (a session's start date is fixed).
      if current == .pulse, wanted == .workout { switchToWorkout() }
      return
    }
    guard !starting else { return }
    starting = true
    defer { starting = false }
    await requestAuthorization()
    let configuration = wanted.configuration
    do {
      let s = try HKWorkoutSession(healthStore: store, configuration: configuration)
      let b = s.associatedWorkoutBuilder()
      b.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: configuration)
      s.delegate = self
      b.delegate = self
      session = s
      builder = b
      ending = false
      let now = Date()
      s.startActivity(with: now)
      try await b.beginCollection(at: now)
      startDate = now
      mode = wanted
      errorText = nil
      do {
        try await s.startMirroringToCompanionDevice()
        setPhoneConnected(true)
      } catch {
        // The session still runs on the watch; the heart rate just doesn't reach the iPhone.
        setPhoneConnected(false)
        errorText = error.localizedDescription
      }
    } catch {
      errorText = error.localizedDescription
      // Do not leave a half-started session running (it would keep the watch in workout mode).
      session?.end()
      builder?.discardWorkout()
      reset()
    }
  }

  private func switchToWorkout() {
    guard mode == .pulse else { return }
    next = .workout
    end()
  }

  /// End the current session: a workout is saved, a pulse session discarded. Safe to call repeatedly.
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
    if mode == .workout {
      do {
        try await b.endCollection(at: date)
        _ = try await b.finishWorkout()
      } catch {
        errorText = error.localizedDescription
      }
    } else {
      b.discardWorkout()
    }
    let following = next
    reset()
    if let following { await start(following) } else { closeApp() }
  }

  /// Nothing runs any more (Stop in the phone app, the browser's end, a safety net): leave the watch on its clock
  /// face instead of the idle "Indoor rowing" screen. watchOS has no API for this and would otherwise keep showing
  /// the app on wrist raise for its "Return to Clock" time, so the app quits itself. The workout is saved by then.
  /// Not with an error to show; the next startWatchApp from the iPhone launches the app again as usual.
  private func closeApp() {
    Task {
      try? await Task.sleep(for: .seconds(1))
      guard self.mode == nil, !self.starting, self.errorText == nil else { return }
      exit(0)
    }
  }

  private func reset() {
    session = nil
    builder = nil
    mode = nil
    next = nil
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
      self.next = nil
      self.end()
    }
  }

  private func send(_ message: WatchMessage) {
    guard let s = session, let data = try? JSONEncoder().encode(message) else { return }
    Task {
      do {
        try await s.sendToRemoteWorkoutSession(data: data)
      } catch {
        // The mirrored session is broken or not set up (yet): the heart rate goes over WatchConnectivity instead,
        // so the browser does not lose it for the rest of the workout.
        if let bpm = message.hr { self.sendHeartRateFallback(bpm) }
      }
    }
  }

  /// Heart rate over WatchConnectivity, only while the iPhone app is reachable (never queued: an old value is useless).
  private func sendHeartRateFallback(_ bpm: Int) {
    guard WCSession.isSupported() else { return }
    let wc = WCSession.default
    guard wc.activationState == .activated, wc.isReachable else { return }
    wc.sendMessage(["hr": bpm, "at": Date().timeIntervalSince1970], replyHandler: nil, errorHandler: nil)
  }

  fileprivate func collected(_ types: Set<HKSampleType>) {
    let hrType = HKQuantityType(.heartRate)
    guard types.contains(hrType), let q = builder?.statistics(for: hrType)?.mostRecentQuantity() else { return }
    let bpm = Int(q.doubleValue(for: HKUnit.count().unitDivided(by: .minute())).rounded())
    heartRate = bpm
    send(WatchMessage(hr: bpm))
  }

  /// A command from the iPhone. "end" only ends a workout and "stop" only a pulse session, so a command meant for
  /// one can never end the other.
  private func command(_ cmd: String, then: String?) {
    switch cmd {
    case "start":
      switchToWorkout()
    case "end" where mode == .workout:
      if then == WatchMode.pulse.rawValue, next == nil { next = .pulse }
      end()
    case "stop" where mode == .pulse:
      next = nil
      end()
    default:
      break
    }
  }

  fileprivate func received(_ data: [Data]) {
    for d in data {
      guard let m = try? JSONDecoder().decode(WatchMessage.self, from: d), let cmd = m.cmd else { continue }
      command(cmd, then: m.then)
    }
  }

  /// A command over WatchConnectivity. `at` is when the iPhone sent it: a queued message from an earlier session
  /// must not end the current one. "start" never comes this way (a late start would be wrong).
  fileprivate func receivedCommand(_ info: [String: Any]) {
    guard let cmd = info["cmd"] as? String, cmd != "start", running else { return }
    if let at = info["at"] as? TimeInterval, let start = startDate, Date(timeIntervalSince1970: at) < start { return }
    command(cmd, then: info["then"] as? String)
  }

  fileprivate func stateChanged(_ state: HKWorkoutSessionState, date: Date) {
    switch state {
    case .stopped:
      // The iPhone stopped the mirrored session: end it here (a workout is saved).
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
    Task { @MainActor in
      guard self.session === workoutSession else { return }
      self.stateChanged(toState, date: date)
    }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    Task { @MainActor in self.errorText = error.localizedDescription }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    Task { @MainActor in self.received(data) }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
    Task { @MainActor in
      guard self.session === workoutSession else { return }
      self.setPhoneConnected(false)
    }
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
