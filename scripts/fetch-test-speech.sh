#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p tests/fixtures
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
# Public speech samples solely for local recognition regression; do not publish them as family material.
curl --fail --location --retry 2 --max-time 60 --silent --show-error https://raw.githubusercontent.com/sovse/Rus-SpeechRecognition-LSTM-CTC-VoxForge/0ada9aa5d037622faade81ce1a9a0136cb17e849/test.wav -o tests/fixtures/ru-family.wav
# Wikitongues, Nick Panzarella, Raluca speaking Romanian, CC BY-SA 4.0. Audio excerpt, 5–17 s.
curl --fail --location --retry 2 --max-time 60 --silent --show-error 'https://upload.wikimedia.org/wikipedia/commons/a/a8/WIKITONGUES-_Raluca_speaking_Romanian.webm' -o "$tmp"
ffmpeg -hide_banner -loglevel error -y -i "$tmp" -ss 5 -t 12 -vn -ar 16000 -ac 1 tests/fixtures/ro-family.wav
