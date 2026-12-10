#!/usr/bin/env bash
# Installs the app and the Fake Wallet on the running emulator, then runs the Maestro flows.
set -u
cd "$(dirname "$0")"
mkdir -p out
adb install -r apk/app-release.apk
adb install -r apk/fakewallet-v1-debug.apk
adb shell pm list packages | grep -iE "exitdoor|fakewallet" | tee out/packages.txt

which="${1:-all}"
status=0
for flow in flows/*.yaml; do
  name="$(basename "$flow" .yaml)"
  if [ "$which" != "all" ] && [ "$which" != "$name" ]; then continue; fi
  adb shell screenrecord --bit-rate 6000000 --time-limit 175 "/sdcard/$name.mp4" &
  rec=$!
  (cd out && maestro test "../$flow" --debug-output "debug-$name") || status=1
  maestro hierarchy > "out/hierarchy-$name.json" 2>/dev/null || true
  adb shell pkill -INT screenrecord || true
  wait $rec 2>/dev/null || true
  sleep 2
  adb pull "/sdcard/$name.mp4" "out/$name.mp4" || true
done
adb exec-out screencap -p > out/final.png || true
adb logcat -d -t 4000 > out/logcat.txt || true
find out -type f | head -100
exit $status
