#!/usr/bin/env bash
# Read-only overview: local, main on GitHub, the latest release, what's waiting to be released,
# and the mockups. Changes nothing (it only runs git fetch).
#   ./scripts/status.sh             fetch, then show it
#   ./scripts/status.sh --json      machine-readable
#   ./scripts/status.sh --no-fetch  work offline
source "$(dirname "$0")/_lib.sh"
for a in "$@"; do [[ "$a" == -h || "$a" == --help ]] && { sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'; exit 0; }; done
exec node scripts/status.mjs "$@"
