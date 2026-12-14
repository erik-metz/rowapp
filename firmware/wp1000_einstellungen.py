"""Schreibt die WP1000-Kalibrierung per Bluetooth in den ESP Rowing Monitor (dauerhaft im EEPROM)."""
import asyncio, struct, sys
from bleak import BleakClient, BleakScanner

CP = "51ba0a00-8853-477c-bf43-6a09c36aac9f"

INERTIA = 0.328          # kg*m^2 (so gewaehlt, dass 100 Zuege = 700 m wie Christopeit-Computer)
MAGIC = 2.8
IMPULSES = 6
SPROCKET_CM = float(sys.argv[1]) if len(sys.argv) > 1 else 4.9   # Radius Gurttrommel in cm

machine = bytes([21]) + struct.pack("<fBBH", INERTIA, round(MAGIC * 35), IMPULSES, round(SPROCKET_CM * 1000))
sensor = bytes([22, 7, 7])                                   # Entprellung 7 ms, Stopp nach 7 s
drag = bytes([23, round(0.9 * 255), 6]) + struct.pack("<HHB", 2000, 12000, 1)
times = 800 | (400 << 12)                                    # min. Erholung 800 ms, min. Zug 400 ms
stroke = bytes([24, (6 << 2) | 1]) + struct.pack("<hhh", 0, 0, 0) + times.to_bytes(3, "little") + bytes([200])

async def senden(name, msg):
    """Jeder Befehl in einer eigenen Verbindung (der ESP32 beantwortet pro Verbindung nur zuverlaessig den ersten)."""
    dev = await BleakScanner.find_device_by_filter(lambda d, a: "Rowing" in (a.local_name or d.name or ""), timeout=15)
    if not dev:
        sys.exit("ESP32 nicht gefunden")
    replies = asyncio.Queue()
    async with BleakClient(dev) as c:
        await c.start_notify(CP, lambda _, d: replies.put_nowait(bytes(d)))
        await c.write_gatt_char(CP, msg, response=False)
        if msg[0] == 31:
            print("Neustart ausgeloest"); return
        try:
            r = await asyncio.wait_for(replies.get(), 6)
            print(f"{name:13s} {msg.hex(' ')} -> {r.hex(' ')}", "OK" if r[-1] == 1 else "FEHLER")
        except TimeoutError:
            print(f"{name:13s} keine Antwort")
    await asyncio.sleep(1.5)

async def main():
    for name, msg in [("Maschine", machine), ("Sensor", sensor), ("Widerstand", drag), ("Zugerkennung", stroke)]:
        await senden(name, msg)
    await senden("Neustart", bytes([31]))

asyncio.run(main())
