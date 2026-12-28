#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rev=39021c5372df3d311c9968583c60331e03ab097b
dir=src/vendor/tinyasr
mkdir -p "$dir/models"
get() {
  local path="$1" dest="$2" expected="$3" temp
  if [[ -f "$dest" && "$(git hash-object "$dest")" == "$expected" ]]; then return; fi
  temp="$(mktemp "$dest.XXXXXX")"
  curl --fail --location --retry 3 --max-time 180 --silent --show-error "https://raw.githubusercontent.com/dkaraush/tinyasr/$rev/$path" -o "$temp"
  if [[ "$(git hash-object "$temp")" != "$expected" ]]; then rm -f "$temp"; echo "TinyASR integrity check failed: $path" >&2; return 1; fi
  mv "$temp" "$dest"
}
get web/tinyasr.wasm "$dir/tinyasr.wasm" 6c9551ff018670cd817e98622a7c37583d1b3834
get web/tinyasr-relaxed.wasm "$dir/tinyasr-relaxed.wasm" 3d6aa0b1d14b37eb779ebe31992eedd6fef8f47e
get models/en-ru-uk.tzf.gz "$dir/models/en-ru-uk.tzf.gz" b3c9fc7d8f0270eaeae847dfb85d43e81450308f
get models/ro-sq.tzf.gz "$dir/models/ro-sq.tzf.gz" 46092b338d97dc2892daa5025f33ea5ce5cccf6c
get models/silero_vad.onnx.gz "$dir/models/silero_vad.onnx.gz" a7c248644718ed29544de783889463a292995045
get models/tinypar.tpar.gz "$dir/models/tinypar.tpar.gz" 32979b5bb15f2d83da7d5de3a78cd2c402d41011
get LICENSE "$dir/LICENSE" f288702d2fa16d3cdf0035b15a9fcbc552cd88e7
