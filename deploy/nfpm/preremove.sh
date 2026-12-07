#!/bin/sh
# Stops the service on removal ($1 is "remove"/"0"), not on upgrade ("upgrade"/"1").
command -v systemctl >/dev/null 2>&1 || exit 0
case "$1" in
  remove|0) systemctl disable --now fluidnettest-server >/dev/null 2>&1 || true ;;
esac
