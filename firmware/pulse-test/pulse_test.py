"""Live pulse display for the ESP Rowing Monitor.

Connects over Bluetooth, counts every sensor impulse and shows it on
http://localhost:8765 (also reachable from other devices on the Wi-Fi via the Mac's IP).
Start: python pulse_test.py   (requires: pip install bleak)
Every received delta time is appended to recording.csv next to this script.
"""
import asyncio, json, socket, struct, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from bleak import BleakClient, BleakScanner

CP = "51ba0a00-8853-477c-bf43-6a09c36aac9f"   # Settings Control Point
DT = "ae5d11ea-62f6-4789-b809-6fc93fee92b9"   # Delta Times
PORT = 8765
PAGE = (Path(__file__).parent / "index.html").read_bytes()
LOG = Path(__file__).parent / "recording.csv"   # each line: receive time, delta in µs

state = {"status": "searching for ESP32 …", "count": 0, "last": [], "lastAt": 0, "offset": 0}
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
        state["status"] = "searching for ESP32 … (if it is asleep: press RST)"
        try:
            dev = await BleakScanner.find_device_by_filter(
                lambda d, a: "Rowing" in (a.local_name or d.name or ""), timeout=10)
        except Exception as e:  # e.g. Bluetooth is off on the Mac
            state["status"] = f"Bluetooth on the Mac not ready ({e.__class__.__name__}) …"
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
                state["status"] = "connected"
                await gone.wait()
        except Exception as e:  # connection lost -> search again
            state["status"] = f"Connection lost ({e.__class__.__name__}), searching again …"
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
    print(f"Display: http://localhost:{PORT}  |  on Wi-Fi: http://{lan_ip()}:{PORT}", flush=True)
    asyncio.run(ble_loop())
