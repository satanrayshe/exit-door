#!/usr/bin/env bash
# Installs the app and the Fake Wallet on the running emulator, then runs the Maestro flows.
set -u
cd "$(dirname "$0")"
mkdir -p out
adb install -r apk/app-release.apk
adb install -r apk/fakewallet-v1-debug.apk
adb shell pm list packages | grep -iE "exitdoor|fakewallet" | tee out/packages.txt

# Cold start once before the flows, so a crash at launch is caught with its stack trace.
adb logcat -c || true
adb shell monkey -p dev.exitdoor.app -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
sleep 20
adb shell pidof dev.exitdoor.app > out/pid.txt || echo "not running after launch" | tee out/pid.txt
adb logcat -d -b crash > out/crash-launch.txt || true
adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|exitdoor|SoLoader|libc    :|DEBUG   :" | tail -300 > out/launch.txt || true
adb exec-out screencap -p > out/launch.png || true
tail -60 out/crash-launch.txt

which="${1:-all}"
status=0
for flow in flows/*.yaml; do
  name="$(basename "$flow" .yaml)"
  if [ "$which" != "all" ] && [ "$which" != "$name" ]; then continue; fi
  adb shell screenrecord --bit-rate 6000000 --time-limit 180 "/sdcard/$name.mp4" &
  rec=$!
  (cd out && maestro test "../$flow" --debug-output "debug-$name") || status=1
  maestro hierarchy > "out/hierarchy-$name.json" 2>/dev/null || true
  adb shell pkill -INT screenrecord || true
  wait $rec 2>/dev/null || true
  sleep 2
  adb pull "/sdcard/$name.mp4" "out/$name.mp4" || true
done
# Share a link to the app the way another app would, and capture where it lands.
adb shell am start -a android.intent.action.SEND -t text/plain -n dev.exitdoor.app/.MainActivity \
  --es android.intent.extra.TEXT "https://www.geckoterminal.com/solana/tokens/SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3" || true
sleep 15
adb exec-out screencap -p > out/shared.png || true
adb exec-out screencap -p > out/final.png || true
adb logcat -d -b crash > out/crash.txt || true
adb logcat -d -t 4000 > out/logcat.txt || true
find out -type f | head -100
exit $status
