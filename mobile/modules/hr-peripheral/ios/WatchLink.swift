import ExpoModulesCore
import HealthKit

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
final class WatchLink: NSObject, HKWorkoutSessionDelegate {
  static let shared = WatchLink()

  var emit: ((String, [String: Any]) -> Void)?

  private let store = HKHealthStore()
  private var session: HKWorkoutSession?
  private var installed = false
  private(set) var heartRate = 0

  var active: Bool { session != nil }

  func snapshot() -> [String: Any] {
    ["available": HKHealthStore.isHealthDataAvailable(), "active": active, "bpm": heartRate]
  }

  func install() {
    guard !installed, HKHealthStore.isHealthDataAvailable() else { return }
    installed = true
    // The RowApp browser starts the watch workout with the first strokes and ends it with the workout.
    HrPeripheral.shared.onCommand = { [weak self] cmd in self?.handle(cmd) }
    store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
      DispatchQueue.main.async { self?.attach(mirrored) }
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
      guard !active else { return }
      Task {
        do { try await self.startOnWatch() } catch {
          DispatchQueue.main.async { self.emit?("onError", ["message": error.localizedDescription]) }
        }
      }
    case "end":
      endOnWatch()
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
    emitState()
  }

  private func detach() {
    session = nil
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
}
