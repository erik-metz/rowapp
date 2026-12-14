# Prototype (frozen reference)

The original single-page prototype of RowApp: plain HTML/JS (`index.html`, `app.js`) plus a small Python server
(`server.py`) that serves the page and generates voice prompts (Piper offline, Microsoft neural voices via `edge-tts`).

**This folder is frozen.** Its UI and code are in German on purpose and must not be changed:
the golden tests in `tests/` load `app.js` and compare the Next.js modules against it 1:1.
New work belongs in `src/`.

## Run it

```sh
cd prototype
python3 -m venv tts/venv && tts/venv/bin/pip install -r requirements.txt
# optional offline voices (Piper) into tts/stimmen/, e.g. de_DE-thorsten-high.onnx + .onnx.json
tts/venv/bin/python server.py      # http://localhost:8090
```

On macOS you can also double-click `start.command`. It starts the server if needed and opens the page in Brave or Chrome.

Browser: Chrome/Edge, or Brave with `brave://flags/#brave-web-bluetooth-api` (Web Bluetooth is required for the rower;
the prototype also has a simulation mode).
