"""Kleiner Server fürs Ruderspiel: liefert die Seite aus und erzeugt Sprachansagen.

Zwei Arten von Stimmen:
- Piper (lokal auf dem Mac, offline)
- Microsoft-Neuralstimmen über edge-tts (sehr natürlich, brauchen Internet; es wird nur
  der Ansagetext wie "Zugrate 24" übertragen). Einmal erzeugte Ansagen landen in
  tts/cache und funktionieren danach auch offline. Ohne Internet springt Piper ein.

Start:  tts/venv/bin/python server.py      ->  http://localhost:8090
"""
import asyncio, hashlib, io, json, subprocess, threading, wave
from collections import OrderedDict
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).parent
VOICE_DIR = ROOT / "tts" / "stimmen"
CACHE_DIR = ROOT / "tts" / "cache"
PORT = 8090
# Online-Stimmen (Microsoft Neural über edge-tts): id -> (Anzeigename, Stimme, Tonhöhe, Lautstärke, Tempo-Zuschlag)
EDGE = {
    "edge:florian": ("Florian (männlich, sehr natürlich)", "de-DE-FlorianMultilingualNeural", "+0Hz", "+0%", 0),
    "edge:seraphina": ("Seraphina (weiblich, sehr natürlich)", "de-DE-SeraphinaMultilingualNeural", "+0Hz", "+0%", 0),
    "edge:conrad": ("Conrad (männlich, klar)", "de-DE-ConradNeural", "+0Hz", "+0%", 0),
    "edge:katja": ("Katja (weiblich, klar)", "de-DE-KatjaNeural", "+0Hz", "+0%", 0),
    "edge:killian": ("Killian (männlich, jung)", "de-DE-KillianNeural", "+0Hz", "+0%", 0),
    "edge:amala": ("Amala (weiblich, jung)", "de-DE-AmalaNeural", "+0Hz", "+0%", 0),
    "edge:drill": ("Drill-Instructor (Conrad, tief & laut)", "de-DE-ConradNeural", "-12Hz", "+30%", 12),
    "edge:drill2": ("Drill-Instructor (Killian, zackig)", "de-DE-KillianNeural", "-6Hz", "+30%", 15),
}
FALLBACK = "de_DE-thorsten-high"  # wenn kein Internet

NAMES = {  # Anzeigename
    "de_DE-thorsten-high": "Thorsten (männlich, beste Qualität)",
    "de_DE-thorsten_emotional-medium#angry": "Drill-Instructor (Thorsten, scharf)",
    "de_DE-thorsten_emotional-medium#amused": "Thorsten gut gelaunt (männlich)",
    "de_DE-kerstin-low": "Kerstin (weiblich)",
    "de_DE-ramona-low": "Ramona (weiblich)",
}

_voices, _locks, _cache, _cache_lock = {}, {}, OrderedDict(), threading.Lock()


EMOTIONS = ("angry", "amused")


def available():
    return list(EDGE) + local_voices()


def local_voices():
    out = []
    for p in sorted(VOICE_DIR.glob("*.onnx")):
        if "emotional" in p.stem:
            out += [f"{p.stem}#{e}" for e in EMOTIONS]
        else:
            out.append(p.stem)
    return out


def get_voice(name):
    if name not in _voices:
        _voices[name] = PiperVoice.load(str(VOICE_DIR / f"{name}.onnx"))
        _locks[name] = threading.Lock()
    return _voices[name], _locks[name]


def synth(name, text, rate):
    """-> (Audiodaten, MIME-Typ)"""
    key = (name, text, rate)
    with _cache_lock:
        if key in _cache:
            _cache.move_to_end(key)
            return _cache[key]
    if name in EDGE:
        try:
            out = (synth_edge(name, text, rate), "audio/mpeg")
        except Exception as e:  # noqa: BLE001  (kein Internet o. ä.) -> lokale Stimme
            print(f"Online-Stimme nicht erreichbar ({e.__class__.__name__}), nehme Piper", flush=True)
            return synth_piper(FALLBACK, text, rate), "audio/wav"
    else:
        out = (synth_piper(name, text, rate), "audio/wav")
    with _cache_lock:
        _cache[key] = out
        while len(_cache) > 400:
            _cache.popitem(last=False)
    return out


def synth_edge(name, text, rate):
    import edge_tts
    _, voice, pitch, volume, boost = EDGE[name]
    pct = round((rate - 1) * 100) + boost
    f = CACHE_DIR / (hashlib.sha1(f"{name}|{pct}|{text}".encode()).hexdigest() + ".mp3")
    if f.exists():
        return f.read_bytes()

    async def run():
        buf = bytearray()
        com = edge_tts.Communicate(text, voice, rate=f"{pct:+d}%", pitch=pitch, volume=volume)
        async for chunk in com.stream():
            if chunk["type"] == "audio":
                buf += chunk["data"]
        return bytes(buf)

    data = asyncio.run(asyncio.wait_for(run(), timeout=8))
    if not data:
        raise RuntimeError("leere Antwort")
    CACHE_DIR.mkdir(exist_ok=True)
    f.write_bytes(data)
    return data


def synth_piper(name, text, rate):
    base, _, emotion = name.partition("#")
    voice, lock = get_voice(base)
    cfg = SynthesisConfig(length_scale=1.0 / rate, speaker_id=_speaker(voice, emotion))
    buf = io.BytesIO()
    with lock, wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=cfg)
    return buf.getvalue()


def _speaker(voice, emotion=""):
    """Bei der 'emotional'-Stimme die gewünschte Stimmung wählen."""
    ids = getattr(voice.config, "speaker_id_map", None) or {}
    for want in (emotion, "amused", "neutral"):
        if want in ids:
            return ids[want]
    return None


_caffeinate = None


def keep_awake(secs):
    """Bildschirm und Mac für `secs` Sekunden wach halten (0 = sofort freigeben)."""
    global _caffeinate
    if _caffeinate and _caffeinate.poll() is None:
        _caffeinate.terminate()
    _caffeinate = subprocess.Popen(["caffeinate", "-d", "-i", "-t", str(secs)]) if secs else None


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/tts/voices":
            body = json.dumps([{"id": v, "name": EDGE[v][0], "group": "online"} for v in EDGE]
                              + [{"id": v, "name": NAMES.get(v, v), "group": "lokal"} for v in local_voices()]).encode()
            return self._send(200, "application/json", body)
        if url.path == "/awake":  # Mac während des Trainings wach halten
            secs = max(0, min(600, int(float(parse_qs(url.query).get("s", ["150"])[0]))))
            keep_awake(secs)
            return self._send(200, "text/plain", b"ok")
        if url.path == "/tts":
            q = parse_qs(url.query)
            name = q.get("v", ["de_DE-thorsten-high"])[0]
            text = q.get("text", [""])[0][:400]
            rate = max(0.6, min(1.6, float(q.get("rate", ["1"])[0])))
            if name not in available() or not text:
                return self._send(404, "text/plain", b"unbekannte Stimme")
            try:
                data, ctype = synth(name, text, rate)
                return self._send(200, ctype, data, cache=not (name in EDGE and ctype == "audio/wav"))
            except Exception as e:  # noqa: BLE001
                return self._send(500, "text/plain", str(e).encode())
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path == "/log":  # Fehlermeldungen der Seite (Sprachausgabe)
            n = min(int(self.headers.get("Content-Length") or 0), 4000)
            print("Seite meldet:", self.rfile.read(n).decode("utf-8", "replace"), flush=True)
            return self._send(204, "text/plain", b"")
        return self._send(404, "text/plain", b"")

    def _send(self, code, ctype, body, cache=False):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "max-age=86400" if cache else "no-store")
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        if not self.path.startswith("/tts"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *a):
        if self.path.startswith("/tts?"):  # zur Fehlersuche: welche Ansagen der Browser abruft
            print("Browser holt:", unquote(self.path[5:])[:120], a[1] if len(a) > 1 else "", flush=True)


PROBEN = ("Sprint in 5 Sekunden. Zugrate 27. Leistung 81 Watt. Früher mit den Beinen drücken.",
          "Sprint in 5 Sekunden! Mach dich bereit! Mehr Druck! Das ist hier kein Kaffeekränzchen!",
          "Zug.", "Zug!", "und")


def vorwaermen():
    """Sprachproben und Metronom-Wörter vorab erzeugen, damit sie sofort abspielbar sind."""
    for v in EDGE:
        for t in PROBEN:
            for r in ((1.0, 1.15) if len(t) < 6 else (1.0,)):
                try:
                    synth(v, t, r)
                except Exception:  # noqa: BLE001
                    return


if __name__ == "__main__":
    threading.Thread(target=vorwaermen, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, directory=str(ROOT)))
    print(f"Ruderspiel: http://localhost:{PORT}", flush=True)
    srv.serve_forever()
