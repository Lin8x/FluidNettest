#!/bin/sh
# Runs after installing or upgrading. It doesn't start a new install by itself.
command -v systemctl >/dev/null 2>&1 || exit 0
systemctl daemon-reload || true
if systemctl is-active --quiet fluidnettest-server; then
  systemctl restart fluidnettest-server || true
else
  echo "FluidNettest server installed. Settings: /etc/fluidnettest/server.env"
  echo "Start it now and on every boot:  sudo systemctl enable --now fluidnettest-server"
fi
