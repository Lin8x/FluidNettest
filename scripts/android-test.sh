#!/usr/bin/env bash
# Opens the Android emulator, builds the app for it, installs and launches it, then runs the CI
# launch check (tests/release/android-launch.sh) on it. The emulator starts right away, in a
# window, while the APK builds. It never releases, tags or pushes anything.
#
#   ./scripts/android-test.sh [--no-build] [--full] [--avd NAME] [--headless] [--stop]
#
#   --no-build   skip the build and test the last APK this script built
#   --full       build the real all-ABI release/FluidNettest.apk (scripts/android.sh), slower
#   --avd NAME   the emulator to open (default: the first one `emulator -list-avds` shows)
#   --headless   no emulator window (it's shut down at the end)
#   --stop       shut the emulator down at the end (a windowed one stays open otherwise)
#
# A phone or emulator that's already connected (adb devices) is used and nothing is opened. With
# several connected, set ANDROID_SERIAL to pick one. Results go to release/android-test/.
source "$(dirname "$0")/_lib.sh"

build=1 full=0 avd="" window=1 stop=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --no-build) build=0 ;;
    --full) full=1 ;;
    --avd) avd="${2:-}"; [[ -n "$avd" ]] || die "--avd needs a name"; shift ;;
    --avd=*) avd="${1#--avd=}" ;;
    --headless) window=0; stop=1 ;;
    --window) window=1 ;;
    --stop) stop=1 ;;
    --keep) stop=0 ;;
    -h|--help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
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

out="$ROOT/release/android-test"
mkdir -p "$out"
adb start-server >/dev/null 2>&1 || true
devices() { adb devices | awk 'NR>1 && $2=="device" {print $1}'; }

emu_pid="" serial="" abi=""
cleanup() {
  [[ -n "$emu_pid" && $stop -eq 1 ]] || return 0
  step "Shutting down the emulator"
  adb -s "$serial" emu kill >/dev/null 2>&1 || true
  for _ in $(seq 1 20); do kill -0 "$emu_pid" 2>/dev/null || return 0; sleep 1; done
  kill "$emu_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM

# 1. Pick a device, or start the emulator now so it boots while the APK builds.
if [[ -n "${ANDROID_SERIAL:-}" ]]; then
  serial="$ANDROID_SERIAL"
  devices | grep -qxF "$serial" || die "ANDROID_SERIAL=$serial isn't connected (adb devices)."
  ok "Using $serial"
elif [[ -n "$(devices)" ]]; then
  [[ "$(devices | wc -l)" -eq 1 ]] || die "Several devices are connected: set ANDROID_SERIAL to one of: $(devices | tr '\n' ' ')"
  serial="$(devices)"
  ok "Using $serial, which is already running"
else
  have emulator || die "No device connected and no emulator: install Android Emulator (SDK Manager > SDK Tools)."
  avds="$(emulator -list-avds 2>/dev/null | grep -v '^INFO' || true)"
  if [[ -z "$avd" ]]; then
    avd="$(head -1 <<<"$avds")"
    [[ -n "$avd" ]] || die "No emulators set up. Make one in Android Studio (Device Manager > Create device)."
  else
    grep -qxF "$avd" <<<"$avds" || die "No emulator named $avd. You have: $(tr '\n' ' ' <<<"$avds")"
  fi
  # A port no other emulator is using, so adb can't pick the wrong one.
  port=5554
  while adb devices | grep -q "emulator-$port"; do port=$((port + 2)); done
  serial="emulator-$port"
  opts=(-avd "$avd" -port "$port" -no-snapshot-save -noaudio -no-boot-anim)
  [[ $window -eq 1 ]] || opts+=(-no-window -gpu swiftshader_indirect)
  # In its own session, so Ctrl-C here doesn't close the emulator window too.
  detach=(); have setsid && detach=(setsid)
  "${detach[@]}" emulator "${opts[@]}" >"$out/emulator.log" 2>&1 </dev/null &
  emu_pid=$!
  # The emulator's CPU type, so only that one is built.
  avd_dir="$(sed -n 's/^path=//p' "${ANDROID_AVD_HOME:-$HOME/.android/avd}/$avd.ini" 2>/dev/null || true)"
  abi="$(sed -n 's/^abi\.type *= *//p' "$avd_dir/config.ini" 2>/dev/null | tr -d '\r' || true)"
  step "Opening the $avd emulator$([[ $window -eq 1 ]] && echo ' in a window' || echo ', headless') ($serial). Building the app while it boots."
fi
export ANDROID_SERIAL="$serial"
[[ -n "$abi" ]] || abi="$(adb -s "$serial" shell getprop ro.product.cpu.abi 2>/dev/null | tr -d '\r' || true)"
case "$abi" in
  x86_64) target=x86_64 ;;
  arm64-v8a) target=aarch64 ;;
  armeabi-v7a) target=armv7 ;;
  *) warn "Couldn't tell the device's CPU type (${abi:-unknown}): building for x86_64"; abi=x86_64 target=x86_64 ;;
esac

# 2. Build: only the device's CPU type, unless --full.
if [[ $full -eq 1 ]]; then
  apk="$ROOT/release/FluidNettest.apk"
else
  apk="$out/FluidNettest-$abi.apk"
fi
if [[ $build -eq 0 && -f "$apk" ]]; then
  warn "Skipping the build: using ${apk#"$ROOT/"}"
elif [[ $full -eq 1 ]]; then
  step "Building release/FluidNettest.apk (all CPU types)"
  "$ROOT/scripts/android.sh"
else
  step "Building the APK for $abi only"
  need_deps
  [[ -n "${NDK_HOME:-}" ]] || NDK_HOME="$(ls -d "$ANDROID_HOME"/ndk/* 2>/dev/null | sort -V | tail -1)"; export NDK_HOME
  [[ -d "${NDK_HOME:-}" ]] || die "Install the Android NDK (SDK Manager > SDK Tools > NDK) or set NDK_HOME."
  declare -A rust_target=([x86_64]=x86_64-linux-android [aarch64]=aarch64-linux-android [armv7]=armv7-linux-androideabi)
  rustup target add "${rust_target[$target]}" >/dev/null
  marker="$out/.build-start"; touch "$marker"
  run npx tauri android build --apk --target "$target"
  built="$(find src-tauri/gen/android/app/build/outputs/apk -name '*-release*.apk' -newer "$marker" | head -1)"
  [[ -n "$built" ]] || die "No APK was built"
  if [[ -z "${ANDROID_KEYSTORE_PATH:-}" ]]; then
    bt="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
    ks="$HOME/.android/debug.keystore"
    [[ -f "$ks" ]] || keytool -genkeypair -keystore "$ks" -storepass android -alias androiddebugkey -keypass android -keyalg RSA -validity 10000 -dname "CN=Android Debug" >/dev/null
    "$bt/apksigner" sign --ks "$ks" --ks-pass pass:android --out "$apk" "$built"
  else
    cp "$built" "$apk"
  fi
  ok "Built ${apk#"$ROOT/"} ($(du -h "$apk" | cut -f1))"
fi
[[ -f "$apk" ]] || die "No APK to test"

# 3. Wait for the emulator to finish booting.
if [[ -n "$emu_pid" ]]; then
  step "Waiting for the emulator to finish booting"
  SECONDS=0
  until [[ "$(adb -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do
    kill -0 "$emu_pid" 2>/dev/null || { tail -20 "$out/emulator.log" >&2; die "The emulator quit while booting (log above)."; }
    (( SECONDS < 420 )) || die "The emulator didn't finish booting in 7 more minutes. See release/android-test/emulator.log"
    sleep 2
  done
  adb -s "$serial" shell input keyevent 82 >/dev/null 2>&1 || true   # unlock the screen
  ok "Emulator is up"
fi

# 4. Install and open it. A copy signed with another key (e.g. the official release) can't be
#    updated in place, so it's removed first.
pkg=io.github.lin8x.fluidnettest
step "Installing and opening FluidNettest on $serial"
if ! res="$(adb -s "$serial" install -r "$apk" 2>&1)"; then
  if grep -qE "UPDATE_INCOMPATIBLE|signatures do not match" <<<"$res"; then
    warn "The installed FluidNettest has a different signature: uninstalling it first."
    adb -s "$serial" uninstall "$pkg" >/dev/null
    adb -s "$serial" install "$apk" >/dev/null || die "Install failed"
  else
    echo "$res" >&2; die "Install failed"
  fi
fi

# 5. The CI launch check: launches it, waits 25s, then checks it's running and showing its
#    interface. It writes screen.png and logcat.txt; the base64 screenshot it prints for CI is
#    left out here.
step "Checking it stays up and shows its interface (about 30s)"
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
if [[ -n "$emu_pid" && $stop -eq 0 ]]; then
  echo "  The emulator stays open and the next run reuses it. Close its window when you're done."
fi
if [[ $status -eq 0 ]]; then
  ok "${B}PASS${N}: FluidNettest is open and showing its interface on $serial"
else
  die "${B}FAIL${N}: the launch check failed on $serial (exit $status). See the screenshot and logcat above."
fi
