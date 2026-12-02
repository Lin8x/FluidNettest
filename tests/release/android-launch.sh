#!/usr/bin/env bash
# Installs the APK, launches it, waits, and checks the app is still running with a window.
# Writes logcat.txt and screen.png. Used by .github/workflows/android-smoke.yml.
set -uo pipefail
apk="$1"; pkg=io.github.lin8x.fluidnettest
adb shell dumpsys webviewupdate | grep -i "current webview package" || true
adb install -r "$apk" || { echo "::error::install failed"; exit 1; }
adb logcat -c
adb shell am start -W -n "$pkg/.MainActivity"
sleep 25
adb exec-out screencap -p > screen.png || true
adb logcat -d > logcat.txt
pid="$(adb shell pidof "$pkg" | tr -d '\r')"
grep -nE "FATAL|AndroidRuntime|panicked|Abort message|SIGABRT|SIGSEGV|UnsatisfiedLink|$pkg" logcat.txt | head -80
if [[ -z "$pid" ]] || grep -qE "FATAL EXCEPTION|Fatal signal" logcat.txt; then
  echo "::error::FluidNettest crashed or isn't running"
  exit 1
fi
focus="$(adb shell dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' | head -2)"
echo "$focus"
grep -q "$pkg" <<<"$focus" || { echo "::error::FluidNettest has no focused window"; exit 1; }
# The window must show the app's interface, not a blank WebView. On an emulator whose built-in
# WebView is too old for the app (Android 8), it must show the "update your WebView" message.
grep -E "chromium|Console" logcat.txt | grep -iE "uncaught|SyntaxError|TypeError" | head -20
echo "::group::screenshot (base64 PNG)"; base64 -w0 screen.png; echo; echo "::endgroup::"
python3 "$(dirname "$0")/screen-check.py" screen.png || { echo "::error::FluidNettest opened but its interface didn't render (blank screen)"; exit 1; }
echo "FluidNettest is running (pid $pid) and showing its interface"
