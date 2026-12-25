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
# A project made in the app must still be there after the app is closed and opened again.
ui() { python3 "$(dirname "$0")/android-ui.py" "$@"; }
show() { adb exec-out screencap -p > screen.png; adb logcat -d > logcat.txt; echo "::group::screenshot (base64 PNG)"; base64 -w0 screen.png; echo; echo "::endgroup::"; echo "::error::$1"; exit 1; }
if ui wait "No projects yet" 20; then
  # The first template: it's on screen on the smallest phones too. Enter confirms the name.
  ui tap "My home network" && ui wait "New project:" 20 && adb shell input text KeepMe && sleep 1 \
    && adb shell input keyevent KEYCODE_ENTER && ui wait "Find devices" 20 || show "couldn't make a project"
  sleep 3
  adb shell am force-stop "$pkg"
  adb shell am start -W -n "$pkg/.MainActivity"
  ui wait "KeepMe" 60 || show "the project was gone after closing and reopening the app"
  echo "A project is still there after closing and reopening the app"
  pid="$(adb shell pidof "$pkg" | tr -d '\r')"
else
  echo "::warning::The Projects screen isn't readable here (an old WebView): skipped the saving test"
fi
# Settings > App icon switches launcher aliases. Turn each one on the way the app does, and check
# that the launcher then finds exactly that one and that it opens the app.
if adb root >/dev/null 2>&1 && adb wait-for-device && [[ "$(adb shell id -u | tr -d '\r')" == 0 ]]; then
  icons=(MainActivity IconDark IconLight IconMinimal IconOcean IconLagoon IconSunset IconViolet)
  for on in "${icons[@]:1}" MainActivity; do
    adb shell pm enable "$pkg/.$on" >/dev/null
    for off in "${icons[@]}"; do [[ "$off" == "$on" ]] || adb shell pm disable "$pkg/.$off" >/dev/null; done
    found="$(adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$pkg" 2>/dev/null | tr -d '\r' | grep -o "$pkg/.*" | sort -u)"
    [[ "$found" == "$pkg/.$on" ]] || { echo "::error::with $on turned on, the launcher shows: ${found:-nothing}"; exit 1; }
    adb shell am start -W -n "$pkg/.$on" | grep -q "Status: ok" || { echo "::error::$on doesn't open the app"; exit 1; }
  done
  echo "All ${#icons[@]} app icons switch and open the app"
  # The app makes its private data folder when it starts. Without it nothing can be saved.
  data="/data/data/$pkg/no_backup/$pkg"
  adb shell "[ -d $data ]" || { echo "::error::the app has no data folder ($data), so it can't save anything"; exit 1; }
  owner="$(adb shell stat -c %U "$data" | tr -d '\r')"
  [[ "$owner" == u0_a* ]] || { echo "::error::$data belongs to ${owner:-nobody}, not the app"; exit 1; }
  echo "The app's data folder is ready"
else
  echo "This device has no adb root: skipped switching the app icons and the data folder check"
fi
echo "FluidNettest is running (pid $pid) and showing its interface"
