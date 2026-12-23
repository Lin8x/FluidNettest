#!/usr/bin/env bash
# Exports the app icon to every size, format and variant from the layered SVGs in design/icons/.
# Usage: ./scripts/icons.sh                       the chosen icon, into the app
#        ./scripts/icons.sh --try NAME [--out DIR] any concept, into a folder (default: release/icons)
#        ./scripts/icons.sh mockup                refresh mockups/app-icon/art.js
#        ./scripts/icons.sh list                  the icon sources
source "$(dirname "$0")/_lib.sh"
have node || die "Node is needed"
need_deps
exec node scripts/icons.mjs "$@"
