#!/usr/bin/env bash
# Builds the native Linux server packages from the same static binaries as the Docker image:
#   FluidNettest-Server-Linux-{amd64,arm64}.tar.gz   binary, web app, systemd unit, settings
#   FluidNettest-Server-Linux-{amd64,arm64}.deb/.rpm  installs a hardened systemd service
#
#   ./scripts/server-packages.sh [--out release] [--from DIR]
#
# --from takes a folder that already has linux_amd64/ and linux_arm64/ from
# `docker buildx build --target server-files --output type=local` (the release workflow passes it).
# Without it, this runs that build. Needs Docker with buildx; nfpm runs from its container image.
source "$(dirname "$0")/_lib.sh"

out=release; from=""
while (($#)); do
  case "$1" in
    --out) out="$2"; shift 2 ;;
    --from) from="$2"; shift 2 ;;
    -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "Unknown option: $1" ;;
  esac
done
NFPM_IMAGE="goreleaser/nfpm:v2.35.3"
v="$(version)"
mkdir -p "$out"
out="$(cd "$out" && pwd)"

if [[ -z "$from" ]]; then
  have docker || die "Docker is needed to build the server binaries"
  from="$(mktemp -d)"
  step "Building the server for linux/amd64 and linux/arm64"
  run docker buildx build --target server-files --platform linux/amd64,linux/arm64 --output "type=local,dest=$from" .
fi

for arch in amd64 arm64; do
  src="$from/linux_$arch"
  [[ -x "$src/fluidnettest-server" && -f "$src/web/index.html" ]] || die "Missing $src/fluidnettest-server or $src/web"
  name="FluidNettest-Server-Linux-$arch"
  step "$name"
  stage="$(mktemp -d)"
  d="$stage/fluidnettest-server"
  mkdir -p "$d"
  cp "$src/fluidnettest-server" "$d/"
  cp -r "$src/web" "$d/web"
  cp deploy/systemd/fluidnettest-server.service deploy/systemd/server.env LICENSE "$d/"
  cat > "$d/README.txt" <<TXT
FluidNettest server $v for Linux ($arch). A static binary: no dependencies.

Try it:      FNT_WEB_DIR=./web ./fluidnettest-server        then open http://localhost:8080
As a service (systemd), from this folder:
  sudo install -m 755 fluidnettest-server /usr/bin/
  sudo mkdir -p /usr/share/fluidnettest /etc/fluidnettest
  sudo cp -r web /usr/share/fluidnettest/
  sudo install -m 640 server.env /etc/fluidnettest/
  sudo install -m 644 fluidnettest-server.service /etc/systemd/system/
  sudo systemctl daemon-reload && sudo systemctl enable --now fluidnettest-server
The .deb and .rpm packages do all of this for you.
Guide: https://github.com/Lin8x/FluidNettest/blob/main/docs/self-hosting.md
TXT
  tar -C "$stage" -czf "$out/$name.tar.gz" fluidnettest-server
  ok "$name.tar.gz"

  # nfpm reads pkg/ relative to the repository root.
  rm -rf pkg && mkdir -p pkg && cp "$src/fluidnettest-server" pkg/ && cp -r "$src/web" pkg/web
  for fmt in deb rpm; do
    run docker run --rm -u "$(id -u):$(id -g)" -e ARCH="$arch" -e VERSION="$v" -v "$ROOT:/work" -v "$out:/out" -w /work \
      "$NFPM_IMAGE" package -f deploy/nfpm/nfpm.yaml -p "$fmt" -t "/out/$name.$fmt" >/dev/null
    ok "$name.$fmt"
  done
  rm -rf pkg "$stage"
done
