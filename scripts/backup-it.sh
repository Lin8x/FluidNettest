#!/usr/bin/env bash
# Tests every network backup destination against real servers in Docker:
# S3 (SeaweedFS), WebDAV, SFTP and FTP. Add --keep to leave the servers running.
source "$(dirname "$0")/_lib.sh"
have docker || die "Docker is not installed"
need_deps
servers=(fnt-it-s3 fnt-it-dav fnt-it-sftp fnt-it-ftp)
cleanup() { [[ "${1:-}" == --keep ]] || docker rm -f "${servers[@]}" >/dev/null 2>&1 || true; }
trap 'cleanup "${KEEP:-}"' EXIT
[[ "${1:-}" == --keep ]] && KEEP=--keep
docker rm -f "${servers[@]}" >/dev/null 2>&1 || true
step "Starting test servers"
run docker run -d --name fnt-it-s3   -p 8333:8333 -v "$ROOT/tests/fixtures:/cfg:ro" chrislusf/seaweedfs server -s3 -s3.config=/cfg/s3.json
run docker run -d --name fnt-it-dav  -p 8081:80 -e AUTH_TYPE=Basic -e USERNAME=fnt -e PASSWORD=fntpass bytemark/webdav
run docker run -d --name fnt-it-sftp -p 2222:22 atmoz/sftp fnt:fntpass:::upload
run docker run -d --name fnt-it-ftp  -p 2121:21 -p 21000-21010:21000-21010 -e "USERS=fnt|fntpass" -e ADDRESS=127.0.0.1 delfer/alpine-ftp-server
sleep 12
step "S3 and WebDAV"; FNT_IT=1 run npx vitest run tests/backup.integration.test.ts
if have cargo; then
  step "SFTP and FTP"; (cd src-tauri && run cargo test -- --ignored)
else
  warn "cargo not found, skipping SFTP and FTP"
fi
ok "Backup destinations work"
