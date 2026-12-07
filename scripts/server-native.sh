#!/usr/bin/env bash
# Builds the server for macOS or Windows (on that OS, or its CI runner) with the web app, as
#   FluidNettest-Server-macOS.zip         (universal: Apple silicon and Intel)
#   FluidNettest-Server-Windows-x64.zip
# then starts it once and checks /healthz and /readyz.
#   ./scripts/server-native.sh [--out release]
source "$(dirname "$0")/_lib.sh"
out=release
[[ "${1:-}" == "--out" ]] && out="$2"
mkdir -p "$out"; out="$(cd "$out" && pwd)"
[[ -f dist/index.html ]] || { need_deps; run npm run build; }

stage="$(mktemp -d)"; d="$stage/fluidnettest-server"; mkdir -p "$d"
case "$(uname -s)" in
  Darwin)
    name=FluidNettest-Server-macOS
    rustup target add aarch64-apple-darwin x86_64-apple-darwin >/dev/null
    for t in aarch64-apple-darwin x86_64-apple-darwin; do run cargo build --release --locked --manifest-path server/Cargo.toml --target "$t"; done
    run lipo -create -output "$d/fluidnettest-server" server/target/aarch64-apple-darwin/release/fluidnettest-server server/target/x86_64-apple-darwin/release/fluidnettest-server
    cp deploy/launchd/io.github.lin8x.fluidnettest-server.plist "$d/"
    bin="$d/fluidnettest-server" ;;
  MINGW*|MSYS*|CYGWIN*)
    name=FluidNettest-Server-Windows-x64
    run cargo build --release --locked --manifest-path server/Cargo.toml
    cp server/target/release/fluidnettest-server.exe "$d/"
    cp deploy/windows/install-task.ps1 "$d/"
    bin="$d/fluidnettest-server.exe" ;;
  *) die "Run this on macOS or Windows (Linux uses ./scripts/server-packages.sh)" ;;
esac
cp -r dist "$d/web"
cp LICENSE "$d/"

step "Smoke test"
data="$(mktemp -d)"
FNT_DATA="$data" FNT_WEB_DIR="$d/web" FNT_LISTEN=127.0.0.1:18089 FNT_UPDATE=off FNT_DISCOVERY=off "$bin" serve & pid=$!
okay=0
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:18089/healthz >/dev/null 2>&1 && curl -fsS http://127.0.0.1:18089/readyz >/dev/null 2>&1; then okay=1; break; fi
  sleep 1
done
kill "$pid" 2>/dev/null || true
wait "$pid" 2>/dev/null || true
((okay)) || die "The server didn't answer its health checks"
ok "Starts and answers /healthz and /readyz"

(cd "$stage" && if have zip; then zip -9 -qr "$out/$name.zip" fluidnettest-server; else powershell -NoProfile -Command "Compress-Archive -Path fluidnettest-server -DestinationPath '$(cygpath -w "$out/$name.zip" 2>/dev/null || echo "$out/$name.zip")' -Force"; fi)
ok "$name.zip"
