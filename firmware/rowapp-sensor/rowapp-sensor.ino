/* RowApp Sensor: minimal firmware for the ESP32-S3 on the rowing machine.
 *
 * It only measures. Every Hall-sensor impulse is timestamped in an interrupt; the time since the previous impulse
 * (µs) is sent over Bluetooth within ~20 ms. Everything else (stroke detection, drag factor, watts, distance,
 * handle force) is computed in the browser (src/lib/rower/engine.ts), so the force curve can be drawn while the
 * drive is still going on, and the physics can change without reflashing.
 *
 * Bluetooth (GATT):
 *   service        8c7d0001-5a1e-4d2b-9c6a-2f0e5b3a7d10
 *   impulses       8c7d0002-…  notify  u32 index of the first impulse, then 1–4 × u32 delta time (µs), little endian
 *   info           8c7d0003-…  read    u8 protocol version, u8 sensor pin, u16 debounce (ms)
 * The index lets the browser notice lost packets (it then restarts its stroke detection).
 *
 * Board: ESP32-S3 with a USB-UART bridge, A3144 Hall sensor on GPIO 1 (open collector, internal pull-up), RGB LED on GPIO 48.
 * USB serial (115200): one diagnostics line per second (impulses, raw edges, pin level, connection).
 * Build and flash:  arduino-cli compile -u --fqbn esp32:esp32:esp32s3 -p <port> firmware/rowapp-sensor
 *   (the USB port is a UART bridge, so the serial output goes to UART0: no CDCOnBoot)
 *
 * Written for RowApp (no code from ESP Rowing Monitor). */
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

static const uint8_t SENSOR_PIN = 1;  // the WP1000 build is wired to GPIO 1 (found with a pin scan, 2026-12-18)
static const uint8_t LED_PIN = 48;
/** Impulses closer than this are switch bounce (the flywheel never turns that fast). */
static const uint32_t DEBOUNCE_US = 7000;
/** How often waiting impulses are sent (ms). */
static const uint32_t SEND_EVERY_MS = 20;
static const uint8_t PROTOCOL = 1;

#define SERVICE_UUID  "8c7d0001-5a1e-4d2b-9c6a-2f0e5b3a7d10"
#define IMPULSE_UUID  "8c7d0002-5a1e-4d2b-9c6a-2f0e5b3a7d10"
#define INFO_UUID     "8c7d0003-5a1e-4d2b-9c6a-2f0e5b3a7d10"

// ring buffer filled by the interrupt
static const uint16_t RING = 256;
static volatile uint32_t ring[RING];
static volatile uint16_t head = 0;
static volatile uint32_t lastImpulseUs = 0;
static volatile uint32_t impulseCount = 0;  // impulses accepted since boot
static volatile uint32_t edgeCount = 0;     // all edges, bounces included (diagnostics)

static uint16_t tail = 0;
static uint32_t sentIndex = 0;  // index of the next delta to send
static BLECharacteristic *impulses = nullptr;
static volatile bool connected = false;

void IRAM_ATTR onImpulse() {
  const uint32_t now = micros();
  edgeCount++;
  const uint32_t dt = now - lastImpulseUs;
  if (dt < DEBOUNCE_US) return;
  lastImpulseUs = now;
  ring[head] = dt;
  head = (head + 1) % RING;
  impulseCount++;
}

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { connected = true; }
  void onDisconnect(BLEServer *server) override {
    connected = false;
    server->getAdvertising()->start();  // ready for the next connection
  }
};

static void led(uint8_t r, uint8_t g, uint8_t b) { rgbLedWrite(LED_PIN, r, g, b); }

void setup() {
  Serial.begin(115200);
  pinMode(SENSOR_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(SENSOR_PIN), onImpulse, FALLING);
  led(0, 0, 8);

  BLEDevice::init("RowApp Sensor");
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());
  BLEService *service = server->createService(SERVICE_UUID);
  impulses = service->createCharacteristic(IMPULSE_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  impulses->addDescriptor(new BLE2902());
  BLECharacteristic *info = service->createCharacteristic(INFO_UUID, BLECharacteristic::PROPERTY_READ);
  uint8_t infoValue[4] = { PROTOCOL, SENSOR_PIN, (uint8_t)(DEBOUNCE_US / 1000), 0 };
  info->setValue(infoValue, sizeof(infoValue));
  service->start();
  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();
}

void loop() {
  static uint32_t lastSend = 0, lastBlink = 0;
  const uint32_t now = millis();
  if (now - lastSend >= SEND_EVERY_MS) {
    lastSend = now;
    noInterrupts();
    const uint16_t h = head;
    const uint32_t count = impulseCount;
    interrupts();
    uint16_t waiting = (h + RING - tail) % RING;
    if (!connected) {
      tail = h;  // nobody listens: drop
      sentIndex = count;
    } else {
      // more than the ring holds were missed: the index jump tells the browser
      if (count - sentIndex > waiting) sentIndex = count - waiting;
      while (waiting > 0) {
        const uint8_t n = waiting > 4 ? 4 : waiting;  // 4 + 4×4 bytes fit the default 20-byte notification
        uint8_t buf[20];
        memcpy(buf, &sentIndex, 4);
        for (uint8_t i = 0; i < n; i++) {
          const uint32_t dt = ring[tail];
          memcpy(buf + 4 + 4 * i, &dt, 4);
          tail = (tail + 1) % RING;
        }
        impulses->setValue(buf, 4 + 4 * n);
        impulses->notify();
        sentIndex += n;
        waiting -= n;
      }
    }
  }
  // diagnostics over USB, once a second: impulses, raw edges, pin level, Bluetooth
  static uint32_t lastLog = 0;
  if (now - lastLog >= 1000) {
    lastLog = now;
    Serial.printf("impulses %lu edges %lu pin %d connected %d sent %lu\n", (unsigned long)impulseCount, (unsigned long)edgeCount,
                  digitalRead(SENSOR_PIN), connected ? 1 : 0, (unsigned long)sentIndex);
  }
  // LED: green while connected, a short blue blink every 2 s while waiting
  if (connected) led(0, 10, 0);
  else if (now - lastBlink > 2000) { lastBlink = now; led(0, 0, 20); }
  else if (now - lastBlink > 80) led(0, 0, 0);
  delay(2);
}
