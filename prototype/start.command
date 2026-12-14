#!/bin/bash
# Doppelklick startet das Ruderspiel (mit modernen Stimmen) unter http://localhost:8090
cd "$(dirname "$0")"
if ! curl -s -o /dev/null http://localhost:8090/tts/voices; then
  lsof -ti :8090 | xargs kill 2>/dev/null
  nohup tts/venv/bin/python server.py >/dev/null 2>&1 &
  sleep 3
fi
open -a "Brave Browser" http://localhost:8090 2>/dev/null || open -a "Google Chrome" http://localhost:8090 2>/dev/null || open http://localhost:8090
