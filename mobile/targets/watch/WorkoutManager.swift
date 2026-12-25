import Foundation
import HealthKit
import WatchConnectivity

/// What the iPhone wants the watch to do. The phone sends the whole state with every contact (the answer to each heart
/// rate, over the mirrored session, as application context), never single commands: a lost message is made up for by
/// the next one, and applying the same state twice does nothing.
/// Keep in sync with modules/hr-peripheral/ios/WatchLink.swift.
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
/// Keep in sync with modules/hr-peripheral/ios/WatchLink.swift.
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
}

/// Heart rate from the watch sensor, sent to the iPhone, which forwards it to the RowApp browser as a Bluetooth
/// heart-rate strap.
///
/// One HKWorkoutSession runs from Connect to Stop (watch apps only get a continuous heart rate during one). It is never
/// replaced while the heart rate is needed: starting a new one in the middle meant handing it to a locked iPhone again,
/// and the heart rate was gone for the whole workout (2026-12-23). The browser's workout is only a time span within the
/// session: its start begins the collection of the workout builder, its end saves it to Apple Health.
///
/// Every heart rate goes over both channels: the mirrored session, and a WatchConnectivity message, which also wakes the
/// iPhone app in the background. The watch has no buttons; without contact to the iPhone for `orphanTimeout` it ends.
@MainActor
final class WorkoutManager: NSObject, ObservableObject {
  static let shared = WorkoutManager()

  let store = HKHealthStore()
  @Published private(set) var running = false
  @Published private(set) var heartRate: Int = 0
  /// Start of the browser's workout while it runs.
  @Published private(set) var recordStart: Date?
  /// `state.start` of that workout, as received: a Date does not keep every digit, and then no longer compares equal.
  private var recording: Double?
  @Published private(set) var phoneConnected = false
  @Published var errorText: String?

  private var session: HKWorkoutSession?
  private var live: HKLiveWorkoutBuilder?
  /// The session's own builder can only save one workout; further ones in the same session get a plain builder.
  private var liveUsed = false
  private var builder: HKWorkoutBuilder?
  private var heartRateQuery: HKAnchoredObjectQuery?
  private var heartRateAt = Date.distantPast
  private var polling = false
  private var starting = false
  private var sessionStart = Date.distantPast

  private var state = CompanionState()
  /// `start` of the last workout that was recorded: the phone keeps sending it.
  private var doneStart: Double?
  /// Recording and ending happen one after the other.
  private var work: Task<Void, Never>?

  private var ticker: Task<Void, Never>?
  private var lastContact = Date.distantPast
  private var lastSent = Date.distantPast
  private var lastMirrorTry = Date.distantPast
  private var mirrored = false
  private var inFlight = 0

  static let orphanTimeout: TimeInterval = 300
  /// Without an answer for this long the watch shows that the iPhone is missing.
  static let contactWindow: TimeInterval = 20
  static let mirrorRetry: TimeInterval = 15
  static let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String

  private static var configuration: HKWorkoutConfiguration {
    let c = HKWorkoutConfiguration()
    c.activityType = .rowing
    c.locationType = .indoor
    return c
  }

  override init() {
    super.init()
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  func requestAuthorization() async {
    var share: Set<HKSampleType> = [HKObjectType.workoutType(), HKQuantityType(.activeEnergyBurned)]
    // Rowing distance exists from watchOS 11; before, only the total can be saved (`saveOld`).
    if #available(watchOS 11.0, *) { share.insert(HKQuantityType(.distanceRowing)) }
    let read: Set<HKObjectType> = [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned), HKObjectType.workoutType()]
    do {
      try await store.requestAuthorization(toShare: share, read: read)
    } catch {
      errorText = error.localizedDescription
    }
  }

  // MARK: Session (Connect … Stop)

  /// The iPhone opened the watch app (Connect, or it had not heard from the watch for a while).
  func start() async {
    if running { mirrorIfNeeded(now: true); return }
    guard !starting else { return }
    starting = true
    defer { starting = false }
    await requestAuthorization()
    do {
      let s = try HKWorkoutSession(healthStore: store, configuration: Self.configuration)
      let b = s.associatedWorkoutBuilder()
      b.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: Self.configuration)
      s.delegate = self
      session = s
      live = b
      liveUsed = false
      sessionStart = Date()
      lastContact = sessionStart
      errorText = nil
      s.startActivity(with: sessionStart)
      running = true
      readHeartRate(from: sessionStart)
      mirrorIfNeeded(now: true)
      startTicker()
      send()
    } catch {
      errorText = error.localizedDescription
      reset()
    }
  }

  private func endSession() {
    guard let s = session else { return }
    session = nil
    if s.state != .ended { s.end() }
    reset()
    closeApp()
  }

  private func reset() {
    if let q = heartRateQuery { store.stop(q) }
    heartRateQuery = nil
    ticker?.cancel()
    ticker = nil
    session = nil
    live = nil
    builder = nil
    running = false
    mirrored = false
    phoneConnected = false
    recordStart = nil
    recording = nil
    heartRate = 0
    heartRateAt = .distantPast
  }

  /// Nothing runs any more: leave the watch on its clock face instead of the idle "Indoor rowing" screen. watchOS has no
  /// API for this and would otherwise keep showing the app on wrist raise for its "Return to Clock" time, so the app
  /// quits itself. The workout is saved by then. Not with an error to show; the iPhone launches the app again as usual.
  private func closeApp() {
    Task {
      try? await Task.sleep(for: .seconds(1))
      guard !self.running, !self.starting, self.errorText == nil else { return }
      exit(0)
    }
  }

  // MARK: Workout (browser start … end)

  /// Bring the watch to the state the iPhone wants.
  private func apply(_ s: CompanionState) {
    guard running, s.at >= state.at else { return }
    state = s
    guard work == nil else { return } // looked at again when it is done
    if let current = recording, s.start != current || s.end != nil {
      // the browser ended the workout (or started another one without ending this)
      let end = s.start == current ? s.end : s.start
      let own = s.start == current
      run {
        await self.finishRecording(at: Date(timeIntervalSince1970: end ?? Date().timeIntervalSince1970),
          track: own ? s.track ?? [] : [], watts: own ? s.watts : nil)
      }
    } else if recording == nil, let start = s.start, start != doneStart, (s.end ?? .infinity) > sessionStart.timeIntervalSince1970 {
      // also when the end is known already: the watch did not hear of the workout while it ran
      run { await self.beginRecording(start, test: s.test) }
    } else if !s.on, !s.recording {
      endSession()
    }
  }

  private func run(_ step: @escaping @MainActor () async -> Void) {
    work = Task {
      await step()
      self.work = nil
      self.send()
      self.apply(self.state)
    }
  }

  private func beginRecording(_ start: Double, test: Bool) async {
    let date = Date(timeIntervalSince1970: start)
    recording = start
    recordStart = date
    guard !test else { return }
    do {
      let b: HKWorkoutBuilder
      if let live, !liveUsed { b = live; liveUsed = true }
      else { b = HKWorkoutBuilder(healthStore: store, configuration: Self.configuration, device: .local()) }
      try await b.beginCollection(at: date)
      builder = b
    } catch {
      errorText = error.localizedDescription
    }
  }

  private func finishRecording(at end: Date, track: [[Double]], watts: Double?) async {
    guard let start = recordStart else { return }
    doneStart = recording
    defer { recording = nil; recordStart = nil; builder = nil }
    guard let b = builder else { return } // test mode
    do {
      let end = max(end, start.addingTimeInterval(1))
      if !(b is HKLiveWorkoutBuilder) {
        let energy = await samples(HKQuantityType(.activeEnergyBurned), from: start, to: end)
        if !energy.isEmpty { try await b.addSamples(energy) }
      }
      // Extras: the workout is saved without them if the rower does not allow the distance.
      let distance = Self.distanceSamples(track, from: start, to: end)
      if !distance.isEmpty { try? await b.addSamples(distance) }
      if let watts, watts > 0 { try? await b.addMetadata([Self.wattsKey: HKQuantity(unit: .watt(), doubleValue: watts)]) }
      if #unavailable(watchOS 11.0), await saveOld(b, from: start, to: end, metres: track.last?.last ?? 0, watts: watts) { return }
      try await b.endCollection(at: end)
      _ = try await b.finishWorkout()
    } catch {
      errorText = error.localizedDescription
    }
  }

  /// Apple Health has no type for rowing power (only for cycling and running), so the average is a detail of the workout.
  static let wattsKey = "RowApp average power"

  /// The rowed distance as Apple Health wants it: metres per stretch of time. Rowing distance exists from watchOS 11.
  static func distanceSamples(_ track: [[Double]], from start: Date, to end: Date) -> [HKSample] {
    guard #available(watchOS 11.0, *) else { return [] }
    var out: [HKSample] = []
    var from = start, metres = 0.0
    for p in track where p.count == 2 {
      let to = min(end, start.addingTimeInterval(p[0]))
      guard to > from, p[1] > metres else { continue }
      out.append(HKQuantitySample(type: HKQuantityType(.distanceRowing), quantity: HKQuantity(unit: .meter(), doubleValue: p[1] - metres),
        start: from, end: to, device: .local(), metadata: nil))
      from = to
      metres = p[1]
    }
    return out
  }

  /// Before watchOS 11 a workout builder has no place for a rowing distance. The older way to save a workout takes it as a
  /// plain total, which the Fitness app shows as well. (Samples the iPhone adds to the saved workout later are not shown.)
  /// If it fails, the caller saves the workout without the distance.
  private func saveOld(_ b: HKWorkoutBuilder, from start: Date, to end: Date, metres: Double, watts: Double?) async -> Bool {
    guard metres > 0 else { return false }
    let energy = await samples(HKQuantityType(.activeEnergyBurned), from: start, to: end)
    let kcal = energy.reduce(0) { $0 + (($1 as? HKQuantitySample)?.quantity.doubleValue(for: .kilocalorie()) ?? 0) }
    var metadata: [String: Any] = [HKMetadataKeyIndoorWorkout: true]
    if let watts, watts > 0 { metadata[Self.wattsKey] = HKQuantity(unit: .watt(), doubleValue: watts) }
    let workout = HKWorkout(activityType: .rowing, start: start, end: end, workoutEvents: nil,
      totalEnergyBurned: kcal > 0 ? HKQuantity(unit: .kilocalorie(), doubleValue: kcal) : nil,
      totalDistance: HKQuantity(unit: .meter(), doubleValue: metres), device: .local(), metadata: metadata)
    do { try await store.save(workout) } catch { return false }
    b.discardWorkout() // keeps the samples
    let all = energy + (await samples(HKQuantityType(.heartRate), from: start, to: end))
    if !all.isEmpty { try? await store.addSamples(all, to: workout) }
    return true
  }

  private func samples(_ type: HKQuantityType, from: Date, to: Date) async -> [HKSample] {
    let range = HKQuery.predicateForSamples(withStart: from, end: to, options: [.strictStartDate, .strictEndDate])
    let q = HKSampleQueryDescriptor(predicates: [.quantitySample(type: type, predicate: range)], sortDescriptors: [])
    return (try? await q.result(for: store)) ?? []
  }

  // MARK: Heart rate

  /// All heart rates the sensor stores while the session runs, whether or not a workout is being recorded.
  private func readHeartRate(from date: Date) {
    let type = HKQuantityType(.heartRate)
    let got: @Sendable (HKAnchoredObjectQuery, [HKSample]?, [HKDeletedObject]?, HKQueryAnchor?, Error?) -> Void = { [weak self] _, samples, _, _, _ in
      guard let last = (samples as? [HKQuantitySample])?.max(by: { $0.endDate < $1.endDate }) else { return }
      let bpm = Int(last.quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute())).rounded())
      let at = last.endDate
      Task { @MainActor in self?.measured(bpm, at: at) }
    }
    let q = HKAnchoredObjectQuery(type: type, predicate: HKQuery.predicateForSamples(withStart: date, end: nil), anchor: nil,
      limit: HKObjectQueryNoLimit, resultsHandler: got)
    q.updateHandler = got
    heartRateQuery = q
    store.execute(q)
  }

  /// The query's updates come late at times (up to half a minute in tests, although a value was stored every 5 s), so
  /// look for the newest value as well.
  private func pollHeartRate() {
    guard !polling, let s = session, Date().timeIntervalSince(heartRateAt) > 5.5 else { return }
    polling = true
    let since = max(heartRateAt, sessionStart)
    Task {
      let q = HKSampleQueryDescriptor(
        predicates: [.quantitySample(type: HKQuantityType(.heartRate), predicate: HKQuery.predicateForSamples(withStart: since, end: nil))],
        sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)], limit: 1)
      let last = try? await q.result(for: self.store).first
      self.polling = false
      guard self.session === s, let last else { return }
      self.measured(Int(last.quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute())).rounded()), at: last.endDate)
    }
  }

  private func measured(_ bpm: Int, at: Date) {
    guard running, bpm > 0, at > heartRateAt else { return }
    heartRateAt = at
    heartRate = bpm
    send()
  }

  // MARK: iPhone

  /// Send the heart rate over both channels; the answer carries the state the iPhone wants.
  private func send() {
    guard running else { return }
    lastSent = Date()
    var m = WatchMessage(rec: recording, build: Self.build)
    if heartRate > 0 { m.hr = heartRate; m.at = heartRateAt.timeIntervalSince1970 }
    guard let data = m.data else { return }
    if mirrored, let s = session {
      Task {
        do { try await s.sendToRemoteWorkoutSession(data: data) } catch { self.mirrored = false }
      }
    }
    let wc = WCSession.default
    guard WCSession.isSupported(), wc.activationState == .activated, inFlight < 3 else { return }
    inFlight += 1
    wc.sendMessage(["m": data], replyHandler: { [weak self] reply in
      let state = WatchMessage.decode(reply)?.state
      Task { @MainActor in self?.answered(state) }
    }, errorHandler: { [weak self] _ in
      Task { @MainActor in self?.inFlight -= 1 }
    })
  }

  private func answered(_ s: CompanionState?) {
    inFlight -= 1
    received(s)
  }

  private func received(_ s: CompanionState?) {
    guard let s else { return }
    lastContact = Date()
    phoneConnected = running
    apply(s)
  }

  /// Hand the session to the iPhone, and again whenever that link broke.
  private func mirrorIfNeeded(now: Bool = false) {
    guard let s = session, !mirrored, now || Date().timeIntervalSince(lastMirrorTry) > Self.mirrorRetry else { return }
    lastMirrorTry = Date()
    Task {
      do {
        try await s.startMirroringToCompanionDevice()
        if self.session === s { self.mirrored = true; self.send() }
      } catch {
        // WatchConnectivity carries the heart rate meanwhile
      }
    }
  }

  private func startTicker() {
    ticker?.cancel()
    ticker = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(2))
        guard !Task.isCancelled, let self, self.running else { return }
        self.tick()
      }
    }
  }

  private func tick() {
    let now = Date()
    let silent = now.timeIntervalSince(lastContact)
    phoneConnected = silent < Self.contactWindow
    pollHeartRate()
    if now.timeIntervalSince(lastSent) > 5 { send() }
    mirrorIfNeeded()
    if silent > Self.orphanTimeout {
      // the iPhone (and with it the browser) is gone: save what there is, and end
      var s = state
      s.on = false
      if s.recording { s.end = lastContact.timeIntervalSince1970 }
      apply(s)
    }
  }
}

extension WorkoutManager: HKWorkoutSessionDelegate {
  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    guard toState == .stopped || toState == .ended else { return }
    Task { @MainActor in
      // Ended from outside (the iPhone stopped the mirrored session, or watchOS did): save a running workout first.
      guard self.session === workoutSession else { return }
      var s = self.state
      s.on = false
      if s.recording { s.end = date.timeIntervalSince1970 }
      self.apply(s)
    }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    Task { @MainActor in self.errorText = error.localizedDescription }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    let states = data.compactMap { try? JSONDecoder().decode(WatchMessage.self, from: $0).state }
    Task { @MainActor in for s in states { self.received(s) } }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
    Task { @MainActor in
      if self.session === workoutSession { self.mirrored = false }
    }
  }
}

extension WorkoutManager: WCSessionDelegate {
  nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    Task { @MainActor in self.send() }
  }

  nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    let state = WatchMessage.decode(message)?.state
    Task { @MainActor in self.received(state) }
  }

  nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    let state = WatchMessage.decode(applicationContext)?.state
    Task { @MainActor in self.received(state) }
  }
}
