#!/usr/bin/env bash
# Builds the APK and launch-tests it in an Android emulator on this computer: the same check
# .github/workflows/android-smoke.yml runs in CI (tests/release/android-launch.sh). It never
# releases, tags or pushes anything.
#
#   ./scripts/android-test.sh [--no-build] [--avd NAME] [--window] [--keep]
#
#   --no-build   test release/FluidNettest.apk as it is (builds it only if it's missing)
#   --avd NAME   the emulator to boot (default: the first one `emulator -list-avds` shows)
#   --window     show the emulator window instead of running it headless
#   --keep       leave an emulator this script started running afterwards
#
# If a phone or emulator is already connected (adb devices), it's used and nothing is booted.
# With several connected, set ANDROID_SERIAL to pick one. Results go to release/android-test/.
source "$(dirname "$0")/_lib.sh"

build=1 avd="" window=0 keep=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --no-build) build=0 ;;
    --avd) avd="${2:-}"; [[ -n "$avd" ]] || die "--avd needs a name"; shift ;;
    --avd=*) avd="${1#--avd=}" ;;
    --window) window=1 ;;
    --keep) keep=1 ;;
    -h|--help) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "Unknown option: $1 (try --help)" ;;
  esac
  shift
done

# Find the SDK the same places Android Studio puts it.
if [[ -z "${ANDROID_HOME:-}" ]]; then
  for d in "${ANDROID_SDK_ROOT:-}" "$HOME/Android/Sdk" "$HOME/Library/Android/sdk"; do
    [[ -n "$d" && -d "$d" ]] && { ANDROID_HOME="$d"; break; }
  done
fi
[[ -n "${ANDROID_HOME:-}" ]] || die "Set ANDROID_HOME to your Android SDK (Android Studio > Settings > Android SDK)."
export ANDROID_HOME
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
have adb || die "No adb: install Android SDK Platform-Tools (SDK Manager > SDK Tools)."

apk="$ROOT/release/FluidNettest.apk"
out="$ROOT/release/android-test"

# 1. Build
if [[ $build -eq 0 && -f "$apk" ]]; then
  warn "Skipping the build: testing the existing release/FluidNettest.apk"
else
  step "Building the APK"
  "$ROOT/scripts/android.sh"
fi
[[ -f "$apk" ]] || die "No release/FluidNettest.apk to test"

# 2. Find a device, or boot an emulator
adb start-server >/dev/null 2>&1 || true
devices() { adb devices | awk 'NR>1 && $2=="device" {print $1}'; }
emu_pid="" serial=""
cleanup() {
  [[ -n "$emu_pid" && $keep -eq 0 ]] || return 0
  step "Shutting down the emulator"
  adb -s "$serial" emu kill >/dev/null 2>&1 || true
  for _ in $(seq 1 20); do kill -0 "$emu_pid" 2>/dev/null || return 0; sleep 1; done
  kill "$emu_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM

mkdir -p "$out"
if [[ -n "${ANDROID_SERIAL:-}" ]]; then
  serial="$ANDROID_SERIAL"
  devices | grep -qxF "$serial" || die "ANDROID_SERIAL=$serial isn't connected (adb devices)."
  ok "Using $serial"
elif [[ -n "$(devices)" ]]; then
  [[ "$(devices | wc -l)" -eq 1 ]] || die "Several devices are connected: set ANDROID_SERIAL to one of: $(devices | tr '\n' ' ')"
  serial="$(devices)"
  ok "Using the connected device $serial"
else
  have emulator || die "No device connected and no emulator: install Android Emulator (SDK Manager > SDK Tools)."
  if [[ -z "$avd" ]]; then
    avd="$(emulator -list-avds 2>/dev/null | grep -v '^INFO' | head -1)"
    [[ -n "$avd" ]] || die "No emulators set up. Make one in Android Studio (Device Manager > Create device), x86_64 or arm64 to match this computer."
  else
    emulator -list-avds 2>/dev/null | grep -qxF "$avd" || die "No emulator named $avd. You have: $(emulator -list-avds 2>/dev/null | grep -v '^INFO' | tr '\n' ' ')"
  fi
  # A port pair no other emulator is using, so adb can't pick the wrong one.
  port=5554
  while adb devices | grep -q "emulator-$port"; do port=$((port + 2)); done
  serial="emulator-$port"
  opts=(-avd "$avd" -port "$port" -no-snapshot-save -noaudio -no-boot-anim)
  [[ $window -eq 1 ]] || opts+=(-no-window -gpu swiftshader_indirect)
  step "Booting $avd ($serial)$([[ $window -eq 1 ]] || echo ', headless')"
  echo "${D}  emulator log: release/android-test/emulator.log${N}"
  emulator "${opts[@]}" >"$out/emulator.log" 2>&1 &
  emu_pid=$!
  SECONDS=0
  until [[ "$(adb -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do
    kill -0 "$emu_pid" 2>/dev/null || { tail -20 "$out/emulator.log" >&2; die "The emulator quit while booting (log above)."; }
    (( SECONDS < 420 )) || die "The emulator didn't finish booting in 7 minutes. See release/android-test/emulator.log"
    sleep 3
  done
  adb -s "$serial" shell input keyevent 82 >/dev/null 2>&1 || true   # unlock the screen
  ok "Booted in ${SECONDS}s"
fi
export ANDROID_SERIAL="$serial"

# 3. Install, launch and check (the CI test). It writes screen.png and logcat.txt to the folder
#    it runs in; the base64 copy of the screenshot it prints for CI is left out here.
step "Installing and launching on $serial (about 30s)"
rm -f "$out/screen.png" "$out/logcat.txt"
set +e
(cd "$out" && bash "$ROOT/tests/release/android-launch.sh" "$apk") 2>&1 | tee "$out/test.log" |
  awk '/^::group::screenshot/ {skip=1; next} skip && /^::endgroup::/ {skip=0; next} !skip'
status=${PIPESTATUS[0]}
set -e

echo
echo "  screenshot: release/android-test/screen.png"
echo "  logcat:     release/android-test/logcat.txt"
echo "  test log:   release/android-test/test.log"
echo
if [[ $status -eq 0 ]]; then
  ok "${B}PASS${N}: FluidNettest launched and is showing its interface on $serial"
else
  die "${B}FAIL${N}: the launch test failed on $serial (exit $status). Check the screenshot and logcat above."
fi
