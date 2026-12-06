#!/usr/bin/env bash
# Shows which UI mockups in mockups/ are current and which are stale.
# A mockup is stale when the real source files it stands for changed since the commit it was
# approved at (or no longer exist), or when its mockup.json is missing or incomplete.
# Usage: ./scripts/mockup-status.sh [name...]   Exits 1 when any mockup is stale.
source "$(dirname "$0")/_lib.sh"
have node || die "Node is needed to read mockup.json"

dirs=()
if (($#)); then
  for n in "$@"; do [[ -d "mockups/$n" ]] || die "No mockup named $n"; dirs+=("mockups/$n"); done
else
  for d in mockups/*/; do [[ -d "$d" ]] && dirs+=("${d%/}"); done
fi
((${#dirs[@]})) || { warn "No mockups yet (see mockups/README.md)"; exit 0; }

# Prints one mockup.json as shell-safe key=value lines.
read_json() {
  node -e '
    const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const q = (v) => "\x27" + String(v ?? "").replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
    console.log("status=" + q(m.status));
    console.log("artifact=" + q(m.artifact));
    console.log("approved=" + q(m.approved));
    console.log("commit=" + q(m.commit));
    console.log("superseded_by=" + q(m.superseded_by));
    console.log("sources=(" + (m.sources || []).map(q).join(" ") + ")");
  ' "$1"
}

stale=0
age_days() { node -e 'const d=Date.parse(process.argv[1]); console.log(isNaN(d) ? -1 : Math.floor((Date.now()-d)/864e5))' "$1"; }

for d in "${dirs[@]}"; do
  name="${d#mockups/}"
  if [[ ! -f "$d/mockup.json" ]]; then
    echo "${R}✗ stale${N}      ${B}$name${N}  no mockup.json"; stale=1; continue
  fi
  status= artifact= approved= commit= superseded_by=; sources=()
  if ! vars="$(read_json "$d/mockup.json" 2>/dev/null)"; then
    echo "${R}✗ stale${N}      ${B}$name${N}  mockup.json is not valid JSON"; stale=1; continue
  fi
  eval "$vars"
  case "$status" in
    superseded)
      echo "${D}– superseded${N} ${B}$name${N}  replaced by ${superseded_by:-?}; don't use it as a reference"; continue ;;
    draft)
      echo "${Y}• draft${N}      ${B}$name${N}  not approved yet  ${D}$artifact${N}"; continue ;;
    approved) ;;
    *)
      echo "${R}✗ stale${N}      ${B}$name${N}  unknown status '${status}'"; stale=1; continue ;;
  esac

  problems=()
  [[ -n "$approved" ]] || problems+=("no approval date")
  if [[ -z "$commit" ]]; then
    problems+=("no approval commit")
  elif ! git cat-file -e "$commit^{commit}" 2>/dev/null; then
    problems+=("approval commit $commit is not in this repo")
  fi
  changed=()
  if ((${#sources[@]})) && [[ ${#problems[@]} -eq 0 ]]; then
    specs=()
    for s in "${sources[@]}"; do
      specs+=(":(glob)$s")
      [[ -n "$(git ls-files -- ":(glob)$s")" ]] || problems+=("source $s matches no files")
    done
    # Committed changes since approval, plus uncommitted ones in the working tree.
    while IFS= read -r f; do [[ -n "$f" ]] && changed+=("$f"); done < <(
      { git diff --name-only "$commit" HEAD -- "${specs[@]}"; git diff --name-only HEAD -- "${specs[@]}"; } | sort -u)
  fi

  if ((${#problems[@]} || ${#changed[@]})); then
    stale=1
    echo "${R}✗ stale${N}      ${B}$name${N}  approved $approved at ${commit:0:7}"
    for p in "${problems[@]}"; do echo "               $p"; done
    ((${#changed[@]})) && echo "               changed since approval: ${changed[*]}"
    echo "               ${D}Check the real app, then update and republish the mockup or mark it superseded${N}"
  elif ((${#sources[@]} == 0)); then
    echo "${G}✓ current${N}    ${B}$name${N}  approved $approved, not built yet (no sources listed)  ${D}$artifact${N}"
  else
    echo "${G}✓ current${N}    ${B}$name${N}  approved $approved at ${commit:0:7}  ${D}$artifact${N}"
  fi
  days="$(age_days "$approved")"
  if ((days > 365)); then
    echo "               ${Y}approved over a year ago: compare it with current platform design conventions${N}"
  fi
done
exit "$stale"
