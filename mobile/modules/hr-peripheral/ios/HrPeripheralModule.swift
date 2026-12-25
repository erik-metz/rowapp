import CoreBluetooth
import ExpoModulesCore

/// Makes the phone look like a standard Bluetooth heart-rate strap (GATT Heart Rate service 0x180D),
/// so the RowApp browser can connect to it with its normal "connect heart rate" button.
public class HrPeripheralModule: Module {
  private var ble: HrPeripheral { HrPeripheral.shared }
  private var watch: WatchLink { WatchLink.shared }

  public func definition() -> ModuleDefinition {
    Name("HrPeripheral")

    Events("onState", "onSubscribers", "onError", "onWatch", "onCommand")

    OnCreate {
      let emit: (String, [String: Any]) -> Void = { [weak self] name, body in self?.sendEvent(name, body) }
      self.ble.emit = emit
      self.watch.emit = emit
    }

    Function("getState") { () -> [String: Any] in
      self.ble.snapshot()
    }

    // Main queue: Bluetooth and watch state are also changed there by their delegates. The result arrives as onState.
    Function("start") { (name: String) in
      DispatchQueue.main.async { self.ble.start(name: name) }
    }

    /// Stop broadcasting and end the heart rate on the watch. A running watch workout is not ended here: the browser
    /// ends it, and if it stays disconnected, WatchLink's safety net does after a few minutes.
    Function("stop") {
      DispatchQueue.main.async {
        self.ble.stop()
        self.watch.disconnect()
      }
    }

    Function("setHeartRate") { (bpm: Int, rr: [Int]?) in
      // While the watch is connected, its heart rate wins over values from JS (e.g. the simulation).
      // Main queue: the resend timer and the Bluetooth delegate use the same state there.
      DispatchQueue.main.async {
        if self.watch.active { return }
        self.ble.setHeartRate(bpm: bpm, rr: rr ?? [])
      }
    }

    Function("getWatchState") { () -> [String: Any] in
      self.watch.snapshot()
    }

    AsyncFunction("requestHealthAuthorization") { () async throws in
      self.watch.install()
      try await self.watch.requestAuthorization()
    }

    AsyncFunction("connectWatch") { () async throws in
      try await self.watch.connect()
    }

  }
}

private let hrService = CBUUID(string: "180D")
private let hrMeasurement = CBUUID(string: "2A37")
private let bodySensorLocation = CBUUID(string: "2A38")
/// RowApp companion service: the browser writes JSON commands ({"cmd":"start"} / {"cmd":"end"} / {"cmd":"ping"}, with
/// "test": true from its test mode, "m": metres so far, "w": average watts) and reads the state of the phone and the watch as JSON.
/// Keep in sync with COMPANION_UUID in src/lib/ble/heartRate.ts (web app).
private let companionService = CBUUID(string: "FBD74837-DB3D-4D39-BAAE-B76BC721E8DA")
private let companionControl = CBUUID(string: "BE670192-7469-4D4F-BD20-9E54C4106BDE")
private let companionStatus = CBUUID(string: "7C6B0B0E-3B7E-4F4B-9C4C-6C5B5D0E8A21")

/// "start", "end" or "ping"; from the browser's test mode or not; metres rowed so far (ping, end), average watts (end).
struct BrowserCommand {
  let cmd: String
  var test = false
  var metres: Double?
  var watts: Double?
}

final class HrPeripheral: NSObject, CBPeripheralManagerDelegate {
  /// One instance for the JS module and the watch link (which may start it while the app runs in the background).
  static let shared = HrPeripheral()
  static let defaultName = "RowApp HR"

  var emit: ((String, [String: Any]) -> Void)?
  /// Commands written by the browser to the companion service.
  var onCommand: ((BrowserCommand) -> Void)?
  /// The value of the status characteristic.
  var status: (() -> Data)?
  /// Number of connected browsers changed (the watch link ends an orphaned watch workout).
  var onSubscriberCount: ((Int) -> Void)?

  private var manager: CBPeripheralManager?
  private var measurement: CBMutableCharacteristic?
  private var subscribers = Set<UUID>()
  private var wanted = false
  private var name = HrPeripheral.defaultName
  private var serviceAdded = false
  /// Last packet that could not be sent because the transmit queue was full.
  private var pending: Data?
  /// Last heart rate and when it arrived: resent every second while fresh (`resendWindow`), like a chest strap.
  /// The watch delivers a new value only every few seconds (less often with the screen off), and the browser
  /// shows "--" when it hears nothing for 5 s.
  private var last: (bpm: Int, rr: [Int], at: Date)?
  private var resendTimer: DispatchSourceTimer?
  private var statusValue = Data()
  static let resendWindow: TimeInterval = 15

  func snapshot() -> [String: Any] {
    [
      "bluetooth": stateName(manager?.state ?? .unknown),
      // After stop() isAdvertising may still read true for a moment; what we asked for decides.
      "advertising": wanted && (manager?.isAdvertising ?? false),
      "subscribers": subscribers.count,
    ]
  }

  var isRunning: Bool { wanted }
  var subscriberCount: Int { subscribers.count }

  func start(name: String) {
    self.name = name
    wanted = true
    if let m = manager {
      if m.state == .poweredOn { publish(m) }
    } else {
      // The manager powers on asynchronously; publishing continues in peripheralManagerDidUpdateState.
      manager = CBPeripheralManager(delegate: self, queue: nil)
    }
  }

  /// Stop broadcasting (Stop in the app). Does not end a watch workout: only the browser does that.
  func stop() {
    wanted = false
    guard let m = manager else { return }
    m.stopAdvertising()
    m.removeAllServices()
    serviceAdded = false
    measurement = nil
    subscribers.removeAll()
    last = nil
    stopResend()
    emit?("onSubscribers", ["subscribers": 0])
    onSubscriberCount?(0)
    emitState()
  }

  func setHeartRate(bpm: Int, rr: [Int]) {
    last = (bpm, rr, Date())
    startResend()
    notify(bpm: bpm, rr: rr)
  }

  private func notify(bpm: Int, rr: [Int]) {
    guard let m = manager, let c = measurement, !subscribers.isEmpty else { return }
    let data = Self.packet(bpm: bpm, rr: rr)
    if !m.updateValue(data, for: c, onSubscribedCentrals: nil) { pending = data }
  }

  /// Once a second: send the last heart rate again while it is at most `resendWindow` old (RR intervals only once).
  /// The timer stands still while iOS has suspended the app; `resendNow` answers the browser's pings then.
  private func startResend() {
    guard resendTimer == nil else { return }
    let t = DispatchSource.makeTimerSource(queue: .main)
    t.schedule(deadline: .now() + 1, repeating: 1)
    t.setEventHandler { [weak self] in
      self?.resendNow()
    }
    resendTimer = t
    t.resume()
  }

  private func resendNow() {
    guard let l = last else { return }
    if Date().timeIntervalSince(l.at) > Self.resendWindow { stopResend(); return }
    notify(bpm: l.bpm, rr: [])
  }

  private func stopResend() {
    resendTimer?.cancel()
    resendTimer = nil
  }

  /// Heart Rate Measurement (0x2A37): flags, bpm (uint8 or uint16), RR intervals in 1/1024 s.
  /// Flags: bits 1–2 = skin contact supported and detected, bit 4 = RR present.
  static func packet(bpm: Int, rr: [Int]) -> Data {
    var flags: UInt8 = 0x06
    var body = [UInt8]()
    let value = max(0, bpm)
    if value > 255 {
      flags |= 0x01
      body += [UInt8(value & 0xFF), UInt8((value >> 8) & 0xFF)]
    } else {
      body.append(UInt8(value))
    }
    if !rr.isEmpty {
      flags |= 0x10
      for ms in rr.prefix(8) {
        let v = min(65535, max(0, (ms * 1024 + 500) / 1000))
        body += [UInt8(v & 0xFF), UInt8((v >> 8) & 0xFF)]
      }
    }
    return Data([flags] + body)
  }

  private func publish(_ m: CBPeripheralManager) {
    guard wanted else { return }
    if !serviceAdded {
      let c = CBMutableCharacteristic(type: hrMeasurement, properties: [.notify], value: nil, permissions: [])
      // 0x02 = wrist: the heart rate comes from the watch.
      let loc = CBMutableCharacteristic(type: bodySensorLocation, properties: [.read], value: Data([0x02]), permissions: [.readable])
      let service = CBMutableService(type: hrService, primary: true)
      service.characteristics = [c, loc]
      let control = CBMutableCharacteristic(type: companionControl, properties: [.write, .writeWithoutResponse], value: nil, permissions: [.writeable])
      let companion = CBMutableService(type: companionService, primary: true)
      let status = CBMutableCharacteristic(type: companionStatus, properties: [.read], value: nil, permissions: [.readable])
      companion.characteristics = [control, status]
      measurement = c
      serviceAdded = true
      m.add(companion)
      m.add(service) // advertising starts in didAdd
      return
    }
    if !m.isAdvertising {
      m.startAdvertising([
        CBAdvertisementDataServiceUUIDsKey: [hrService],
        CBAdvertisementDataLocalNameKey: name,
      ])
    }
  }

  private func emitState() { emit?("onState", snapshot()) }

  private func stateName(_ s: CBManagerState) -> String {
    switch s {
    case .poweredOn: return "on"
    case .poweredOff: return "off"
    case .unauthorized: return "unauthorized"
    case .unsupported: return "unsupported"
    case .resetting: return "resetting"
    default: return "unknown"
    }
  }

  // MARK: CBPeripheralManagerDelegate

  func peripheralManagerDidUpdateState(_ m: CBPeripheralManager) {
    if m.state == .poweredOn {
      publish(m)
    } else {
      // Bluetooth off or reset: services are gone and must be added again.
      serviceAdded = false
      measurement = nil
      subscribers.removeAll()
    }
    emitState()
  }

  func peripheralManager(_ m: CBPeripheralManager, didAdd service: CBService, error: Error?) {
    if let error {
      serviceAdded = false
      emit?("onError", ["message": error.localizedDescription])
      return
    }
    if service.uuid == hrService { publish(m) }
  }

  func peripheralManager(_ m: CBPeripheralManager, didReceiveWrite requests: [CBATTRequest]) {
    for r in requests where r.characteristic.uuid == companionControl {
      if let data = r.value,
         let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
         let cmd = obj["cmd"] as? String {
        onCommand?(BrowserCommand(cmd: cmd, test: obj["test"] as? Bool ?? false,
          metres: (obj["m"] as? NSNumber)?.doubleValue, watts: (obj["w"] as? NSNumber)?.doubleValue))
        emit?("onCommand", ["cmd": cmd])
      }
    }
    if let first = requests.first { m.respond(to: first, withResult: .success) }
    // The write may have woken the app: use the moment to send the heart rate.
    resendNow()
  }

  func peripheralManager(_ m: CBPeripheralManager, didReceiveRead request: CBATTRequest) {
    guard request.characteristic.uuid == companionStatus else { return m.respond(to: request, withResult: .attributeNotFound) }
    // a value longer than one packet is read in several requests, which must all see the same value
    if request.offset == 0 || statusValue.isEmpty { statusValue = status?() ?? Data() }
    guard request.offset <= statusValue.count else { return m.respond(to: request, withResult: .invalidOffset) }
    request.value = statusValue.subdata(in: request.offset..<statusValue.count)
    m.respond(to: request, withResult: .success)
    resendNow()
  }

  func peripheralManagerDidStartAdvertising(_ m: CBPeripheralManager, error: Error?) {
    if let error { emit?("onError", ["message": error.localizedDescription]) }
    emitState()
  }

  func peripheralManager(_ m: CBPeripheralManager, central: CBCentral, didSubscribeTo characteristic: CBCharacteristic) {
    subscribers.insert(central.identifier)
    emit?("onSubscribers", ["subscribers": subscribers.count])
    onSubscriberCount?(subscribers.count)
  }

  func peripheralManager(_ m: CBPeripheralManager, central: CBCentral, didUnsubscribeFrom characteristic: CBCharacteristic) {
    subscribers.remove(central.identifier)
    emit?("onSubscribers", ["subscribers": subscribers.count])
    onSubscriberCount?(subscribers.count)
  }

  func peripheralManagerIsReady(toUpdateSubscribers m: CBPeripheralManager) {
    guard let data = pending, let c = measurement else { return }
    if m.updateValue(data, for: c, onSubscribedCentrals: nil) { pending = nil }
  }
}
