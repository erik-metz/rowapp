"""Live-Impulsanzeige fuer den ESP Rowing Monitor.

Verbindet sich per Bluetooth, zaehlt jeden Sensorimpuls und zeigt ihn auf
http://localhost:8765 (auch von anderen Geraeten im WLAN ueber die IP des Macs).
Start: python impulstest.py   (benoetigt: pip install bleak)
"""
import asyncio, json, socket, struct, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from bleak import BleakClient, BleakScanner

CP = "51ba0a00-8853-477c-bf43-6a09c36aac9f"   # Settings Control Point
DT = "ae5d11ea-62f6-4789-b809-6fc93fee92b9"   # Delta Times
PORT = 8765
PAGE = (Path(__file__).parent / "index.html").read_bytes()
LOG = Path(__file__).parent / "aufzeichnung.csv"   # jede Zeile: Empfangszeit, Abstand in µs

state = {"status": "suche ESP32 …", "count": 0, "last": [], "lastAt": 0, "offset": 0}
lock = threading.Lock()


def on_deltas(_, data: bytearray):
    vals = struct.unpack("<%dI" % (len(data) // 4), data)
    now = time.time()
    with LOG.open("a") as f:
        f.writelines(f"{now:.3f},{v}\n" for v in vals)
    with lock:
        state["count"] += len(vals)
        state["last"] = ([round(v / 1000, 1) for v in vals] + state["last"])[:12]
        state["lastAt"] = time.time()


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/state"):
            with lock:
                s = dict(state, count=state["count"] - state["offset"], now=time.time())
            body, ctype = json.dumps(s).encode(), "application/json"
        elif self.path.startswith("/reset"):
            with lock:
                state["offset"] = state["count"]
                state["last"] = []
            body, ctype = b"ok", "text/plain"
        else:
            body, ctype = PAGE, "text/html; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


async def ble_loop():
    while True:
        state["status"] = "suche ESP32 … (falls er schläft: RST drücken)"
        try:
            dev = await BleakScanner.find_device_by_filter(
                lambda d, a: "Rowing" in (a.local_name or d.name or ""), timeout=10)
        except Exception as e:  # z. B. Bluetooth am Mac aus
            state["status"] = f"Bluetooth am Mac nicht bereit ({e.__class__.__name__}) …"
            await asyncio.sleep(3)
            continue
        if not dev:
            continue
        try:
            gone = asyncio.Event()
            async with BleakClient(dev, disconnected_callback=lambda _: gone.set()) as c:
                await c.start_notify(CP, lambda *_: None)
                await c.start_notify(DT, on_deltas)
                await c.write_gatt_char(CP, bytes([19, 1]), response=False)
                state["status"] = "verbunden"
                await gone.wait()
        except Exception as e:  # Verbindung verloren -> neu suchen
            state["status"] = f"Verbindung verloren ({e.__class__.__name__}), suche neu …"
            await asyncio.sleep(2)


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("192.0.2.1", 80))
        return s.getsockname()[0]
    except OSError:
        return None


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    print(f"Anzeige: http://localhost:{PORT}  |  im WLAN: http://{lan_ip()}:{PORT}", flush=True)
    asyncio.run(ble_loop())
