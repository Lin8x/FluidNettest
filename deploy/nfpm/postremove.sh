#!/bin/sh
# Data in /var/lib/fluidnettest is kept; remove it yourself if you want it gone.
command -v systemctl >/dev/null 2>&1 && systemctl daemon-reload >/dev/null 2>&1 || true
