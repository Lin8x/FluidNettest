#!/usr/bin/env bash
# Installs the server .deb on this (Ubuntu) machine, starts the systemd service, checks /healthz
# and /readyz, restarts it, checks again, then removes the package. Used by the release workflow.
set -euo pipefail
deb="$1"
sudo apt-get install -y "./$deb" >/dev/null
sudo systemctl enable --now fluidnettest-server
up() { for _ in $(seq 1 30); do curl -fsS http://127.0.0.1:8080/healthz >/dev/null 2>&1 && curl -fsS http://127.0.0.1:8080/readyz >/dev/null && return 0; sleep 1; done; return 1; }
up || { sudo journalctl -u fluidnettest-server --no-pager | tail -50; exit 1; }
curl -fsS http://127.0.0.1:8080/ | grep -qi "<html" || { echo "::error::the web app isn't served"; exit 1; }
sudo systemctl restart fluidnettest-server
up || { echo "::error::didn't come back after a restart"; exit 1; }
systemctl show fluidnettest-server -p User -p DynamicUser | grep -q "DynamicUser=yes"
sudo apt-get remove -y fluidnettest-server >/dev/null
! systemctl is-active --quiet fluidnettest-server
echo "Server package: installs, serves, survives a restart, removes cleanly"
