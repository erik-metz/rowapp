package app.openrowapp.hrperipheral

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.content.Context
import android.os.Build
import android.os.ParcelUuid
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

private fun uuid16(short: String) = UUID.fromString("0000$short-0000-1000-8000-00805f9b34fb")
private val HR_SERVICE = uuid16("180d")
private val HR_MEASUREMENT = uuid16("2a37")
private val BODY_SENSOR_LOCATION = uuid16("2a38")
private val CCCD = uuid16("2902")
/** RowApp companion service: the browser writes JSON commands ({"cmd":"start"} / {"cmd":"end"}).
 *  Keep in sync with COMPANION_UUID in src/lib/ble/heartRate.ts (web app). */
private val COMPANION_SERVICE = UUID.fromString("fbd74837-db3d-4d39-baae-b76bc721e8da")
private val COMPANION_CONTROL = UUID.fromString("be670192-7469-4d4f-bd20-9e54c4106bde")

/**
 * Makes the phone look like a standard Bluetooth heart-rate strap (GATT Heart Rate service 0x180D).
 * Bluetooth permissions (BLUETOOTH_ADVERTISE / BLUETOOTH_CONNECT on Android 12+) are requested in JS before start().
 */
@SuppressLint("MissingPermission")
class HrPeripheralModule : Module() {
  private var server: BluetoothGattServer? = null
  private var measurement: BluetoothGattCharacteristic? = null
  private var advertising = false
  private val subscribers = mutableSetOf<BluetoothDevice>()

  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  private val manager: BluetoothManager?
    get() = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager

  override fun definition() = ModuleDefinition {
    Name("HrPeripheral")

    Events("onState", "onSubscribers", "onError", "onWatch", "onCommand")

    Function("getState") { snapshot() }

    Function("start") { name: String -> start(name) }

    Function("stop") { stop() }

    Function("setHeartRate") { bpm: Int, rr: List<Int>? -> setHeartRate(bpm, rr ?: emptyList()) }

    // No Apple Watch on Android; a Wear OS app is a later stage (Plan 11).
    Function("getWatchState") {
      mapOf("available" to false, "active" to false, "bpm" to 0, "paired" to false, "installed" to false, "authorized" to false)
    }

    AsyncFunction("startWatchWorkout") { throw UnsupportedOperationException("No Apple Watch on Android") }

    Function("endWatchWorkout") { }
    Function("stopAll") { stop() }

    AsyncFunction("requestHealthAuthorization") { }

    AsyncFunction("connectWatch") { }

    OnDestroy { stop() }
  }

  private fun bluetoothName(): String {
    val adapter = manager?.adapter ?: return "unsupported"
    return when (adapter.state) {
      BluetoothAdapter.STATE_ON -> "on"
      BluetoothAdapter.STATE_OFF, BluetoothAdapter.STATE_TURNING_OFF -> "off"
      BluetoothAdapter.STATE_TURNING_ON -> "resetting"
      else -> "unknown"
    }
  }

  private fun snapshot() = mapOf(
    "bluetooth" to bluetoothName(),
    "advertising" to advertising,
    "subscribers" to subscribers.size,
  )

  private fun emitState() = sendEvent("onState", snapshot())

  private fun error(message: String) = sendEvent("onError", mapOf("message" to message))

  private fun start(name: String) {
    val mgr = manager
    val adapter = mgr?.adapter
    if (mgr == null || adapter == null || !adapter.isEnabled) {
      emitState()
      return
    }
    if (server == null) {
      val s = mgr.openGattServer(context, callback) ?: run { error("openGattServer failed"); return }
      val c = BluetoothGattCharacteristic(HR_MEASUREMENT, BluetoothGattCharacteristic.PROPERTY_NOTIFY, 0)
      c.addDescriptor(BluetoothGattDescriptor(CCCD, BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE))
      val loc = BluetoothGattCharacteristic(BODY_SENSOR_LOCATION, BluetoothGattCharacteristic.PROPERTY_READ, BluetoothGattCharacteristic.PERMISSION_READ)
      val service = BluetoothGattService(HR_SERVICE, BluetoothGattService.SERVICE_TYPE_PRIMARY)
      service.addCharacteristic(c)
      service.addCharacteristic(loc)
      // Android allows only one pending addService; the companion service is added in onServiceAdded.
      s.addService(service)
      server = s
      measurement = c
    }
    if (!advertising) {
      // Android cannot advertise a custom name without renaming the phone itself, so the browser sees the
      // phone's Bluetooth name (in the scan response, the advertisement is too small next to the service UUID).
      // `name` is only used on iOS.
      val settings = AdvertiseSettings.Builder()
        .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
        .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
        .setConnectable(true)
        .build()
      val data = AdvertiseData.Builder().addServiceUuid(ParcelUuid(HR_SERVICE)).setIncludeDeviceName(false).build()
      val scan = AdvertiseData.Builder().setIncludeDeviceName(true).build()
      adapter.bluetoothLeAdvertiser?.startAdvertising(settings, data, scan, advertiseCallback)
        ?: error("BLE advertising is not supported on this phone")
    }
  }

  private fun stop() {
    manager?.adapter?.bluetoothLeAdvertiser?.let { try { it.stopAdvertising(advertiseCallback) } catch (_: Exception) {} }
    advertising = false
    server?.close()
    server = null
    measurement = null
    subscribers.clear()
    sendEvent("onSubscribers", mapOf("subscribers" to 0))
    emitState()
  }

  private fun setHeartRate(bpm: Int, rr: List<Int>) {
    val s = server ?: return
    val c = measurement ?: return
    if (subscribers.isEmpty()) return
    val value = packet(bpm, rr)
    for (device in subscribers.toList()) {
      if (Build.VERSION.SDK_INT >= 33) {
        s.notifyCharacteristicChanged(device, c, false, value)
      } else {
        @Suppress("DEPRECATION")
        c.value = value
        @Suppress("DEPRECATION")
        s.notifyCharacteristicChanged(device, c, false)
      }
    }
  }

  private val advertiseCallback = object : AdvertiseCallback() {
    override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
      advertising = true
      emitState()
    }

    override fun onStartFailure(errorCode: Int) {
      advertising = false
      error("Advertising failed ($errorCode)")
      emitState()
    }
  }

  private fun companionService(): BluetoothGattService {
    val control = BluetoothGattCharacteristic(
      COMPANION_CONTROL,
      BluetoothGattCharacteristic.PROPERTY_WRITE or BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE,
      BluetoothGattCharacteristic.PERMISSION_WRITE,
    )
    return BluetoothGattService(COMPANION_SERVICE, BluetoothGattService.SERVICE_TYPE_PRIMARY).apply { addCharacteristic(control) }
  }

  private val callback = object : BluetoothGattServerCallback() {
    override fun onServiceAdded(status: Int, service: BluetoothGattService) {
      if (service.uuid == HR_SERVICE) server?.addService(companionService())
    }

    override fun onCharacteristicWriteRequest(
      device: BluetoothDevice, requestId: Int, characteristic: BluetoothGattCharacteristic,
      preparedWrite: Boolean, responseNeeded: Boolean, offset: Int, value: ByteArray?,
    ) {
      if (characteristic.uuid == COMPANION_CONTROL && value != null) {
        val cmd = Regex("\"cmd\"\\s*:\\s*\"(\\w+)\"").find(String(value, Charsets.UTF_8))?.groupValues?.get(1)
        if (cmd != null) sendEvent("onCommand", mapOf("cmd" to cmd))
      }
      if (responseNeeded) server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
    }

    override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
      if (newState == BluetoothProfile.STATE_DISCONNECTED && subscribers.remove(device)) {
        sendEvent("onSubscribers", mapOf("subscribers" to subscribers.size))
      }
    }

    override fun onCharacteristicReadRequest(device: BluetoothDevice, requestId: Int, offset: Int, characteristic: BluetoothGattCharacteristic) {
      // Body sensor location: 0x02 = wrist (the heart rate comes from the watch).
      val value = if (characteristic.uuid == BODY_SENSOR_LOCATION) byteArrayOf(0x02) else byteArrayOf()
      server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, value)
    }

    override fun onDescriptorReadRequest(device: BluetoothDevice, requestId: Int, offset: Int, descriptor: BluetoothGattDescriptor) {
      val on = subscribers.contains(device)
      val value = if (on) BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE else BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE
      server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, value)
    }

    override fun onDescriptorWriteRequest(
      device: BluetoothDevice, requestId: Int, descriptor: BluetoothGattDescriptor,
      preparedWrite: Boolean, responseNeeded: Boolean, offset: Int, value: ByteArray?,
    ) {
      if (descriptor.uuid == CCCD) {
        val enable = value != null && value.isNotEmpty() && (value[0].toInt() and 0x01) != 0
        val changed = if (enable) subscribers.add(device) else subscribers.remove(device)
        if (changed) sendEvent("onSubscribers", mapOf("subscribers" to subscribers.size))
      }
      if (responseNeeded) server?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
    }
  }

  companion object {
    /** Heart Rate Measurement (0x2A37): flags, bpm (uint8 or uint16), RR intervals in 1/1024 s.
     *  Flags: bits 1–2 = skin contact supported and detected, bit 4 = RR present. */
    fun packet(bpm: Int, rr: List<Int>): ByteArray {
      var flags = 0x06
      val body = mutableListOf<Byte>()
      val value = bpm.coerceAtLeast(0)
      if (value > 255) {
        flags = flags or 0x01
        body += (value and 0xFF).toByte(); body += ((value shr 8) and 0xFF).toByte()
      } else {
        body += value.toByte()
      }
      if (rr.isNotEmpty()) {
        flags = flags or 0x10
        for (ms in rr.take(8)) {
          val v = ((ms * 1024 + 500) / 1000).coerceIn(0, 65535)
          body += (v and 0xFF).toByte(); body += ((v shr 8) and 0xFF).toByte()
        }
      }
      return byteArrayOf(flags.toByte()) + body.toByteArray()
    }
  }
}
