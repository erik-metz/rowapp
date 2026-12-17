"""Writes the WP1000 calibration to the ESP Rowing Monitor over Bluetooth (stored permanently in EEPROM).

Usage: python wp1000_settings.py [drum_radius_cm] [inertia]   (defaults 4.9 and 0.72; requires: pip install bleak)

Power, handle force and distance all scale with the inertia (power and force ~ I, distance ~ I^(1/3)).
After changing it, do a new step test in the app: the steady power and all targets scale with it.
See docs/training-load.md for why 0.72 replaced 0.328.
"""
import asyncio, struct, sys
from bleak import BleakClient, BleakScanner

CP = "51ba0a00-8853-477c-bf43-6a09c36aac9f"

# kg*m^2. Was 0.328, chosen so that 100 strokes = 700 m like the Christopeit computer; that read about 2-3x too
# little power and force (docs/training-load.md). 0.72 is in the range of comparable water rowers (0.72-0.94).
INERTIA = float(sys.argv[2]) if len(sys.argv) > 2 else 0.72
MAGIC = 2.8
IMPULSES = 6
SPROCKET_CM = float(sys.argv[1]) if len(sys.argv) > 1 else 4.9   # belt drum radius in cm

machine = bytes([21]) + struct.pack("<fBBH", INERTIA, round(MAGIC * 35), IMPULSES, round(SPROCKET_CM * 1000))
sensor = bytes([22, 7, 7])                                   # debounce 7 ms, stop after 7 s
# drag factor range (x1e-6): with inertia 0.72 the WP1000 measures about 13000, so the old 2000–12000 rejected it
drag = bytes([23, round(0.9 * 255), 6]) + struct.pack("<HHB", 4000, 30000, 1)
times = 800 | (400 << 12)                                    # min. recovery 800 ms, min. drive 400 ms
stroke = bytes([24, (6 << 2) | 1]) + struct.pack("<hhh", 0, 0, 0) + times.to_bytes(3, "little") + bytes([200])

async def send(name, msg):
    """Each command uses its own connection (the ESP32 only reliably answers the first one per connection)."""
    dev = await BleakScanner.find_device_by_filter(lambda d, a: "Rowing" in (a.local_name or d.name or ""), timeout=15)
    if not dev:
        sys.exit("ESP32 not found")
    replies = asyncio.Queue()
    async with BleakClient(dev) as c:
        await c.start_notify(CP, lambda _, d: replies.put_nowait(bytes(d)))
        await c.write_gatt_char(CP, msg, response=False)
        if msg[0] == 31:
            print("Restart triggered"); return
        try:
            r = await asyncio.wait_for(replies.get(), 6)
            print(f"{name:15s} {msg.hex(' ')} -> {r.hex(' ')}", "OK" if r[-1] == 1 else "ERROR")
        except TimeoutError:
            print(f"{name:15s} no reply")
    await asyncio.sleep(1.5)

async def main():
    for name, msg in [("Machine", machine), ("Sensor", sensor), ("Drag", drag), ("Stroke detection", stroke)]:
        await send(name, msg)
    await send("Restart", bytes([31]))

asyncio.run(main())
