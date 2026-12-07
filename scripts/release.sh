#!/usr/bin/env bash
# One command to ship a release:
#   ./scripts/release.sh            release the version in package.json, or if that's already out, the
#                                   next one from the commits (feat: minor, fix and others: patch)
#   ./scripts/release.sh 1.2.0      release a specific version (or: patch, minor, major, auto)
#   node scripts/fnt.mjs changelog  preview the version and the CHANGELOG section the commits make
#
# It needs a clean checkout of main. It updates main with git pull --ff-only (and stops if that
# can't be done cleanly: it never merges, resets or forces anything), installs dependencies, runs
# every check, sets the version everywhere, dates CHANGELOG.md, commits, tags vX.Y.Z and pushes.
# GitHub Actions then builds the macOS, Windows and Linux installers, the web zip and the
# multi-arch Docker image, and publishes the GitHub release. If the GitHub CLI (gh) is installed
# and signed in, this waits for that build and prints the link. It ends with ./scripts/status.sh.
#
# Options:  --dry           do everything locally but don't push (prints how to push or undo)
#           --skip-checks   skip the type check, tests and builds
#           --no-wait       push and return without waiting for the build
source "$(dirname "$0")/_lib.sh"
# Braces make bash read the whole script before running it, so the git pull below can update
# this file safely.
{

target=""; dry=0; checks=1; wait=1
for a in "$@"; do
  case "$a" in
    --dry|--dry-run) dry=1 ;;
    --skip-checks) checks=0 ;;
    --no-wait) wait=0 ;;
    -h|--help) sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) die "Unknown option: $a" ;;
    *) target="$a" ;;
  esac
done

step "Preparing"
branch="$(git rev-parse --abbrev-ref HEAD)"
[[ "$branch" == main ]] || die "You're on $branch. Releases are made from main: git checkout main"
if [[ -n "$(git status --porcelain)" ]]; then
  die "You have uncommitted changes, so nothing was released. Commit or stash them first:
$(git status --short | sed 's/^/  /')
  (After ./scripts/keys.sh, commit the public key files it wrote: git add docs src-tauri/updater.pub && git commit -m \"Publish the release public keys\")"
fi
[[ -s docs/release-key.fingerprint ]] || die "There's no release key yet. Run ./scripts/keys.sh first."

echo "${D}\$ git pull --ff-only origin main${N}"
if ! pull_out="$(git pull --ff-only origin main 2>&1)"; then
  echo "$pull_out" | sed 's/^/  /' >&2
  die "Couldn't update main with a fast-forward, so nothing was released or changed.
  Your main and origin/main have diverged (or the pull hit a conflict or a network error).
  See how they differ:  git fetch origin && git log --oneline --left-right main...origin/main
  Then reconcile them yourself, for example with git rebase origin/main, and run this again."
fi
[[ -n "$pull_out" ]] && echo "$pull_out" | sed 's/^/  /'
run git fetch --tags --quiet origin

if [[ -z "$target" ]]; then
  cur="$(version)"
  if git rev-parse -q --verify "refs/tags/v$cur" >/dev/null; then target=auto; else target="$cur"; fi
fi

need_deps
(( checks )) && "$ROOT/scripts/check.sh"

step "Tagging"
args=("$target" --skip-checks --no-push)
run node scripts/fnt.mjs release "${args[@]}"
v="$(version)"

if (( dry )); then
  warn "Dry run: v$v is committed and tagged locally only."
  echo "  Push it:  git push origin main v$v"
  echo "  Undo it:  git tag -d v$v && git reset --hard HEAD~1"
  echo; "$ROOT/scripts/status.sh" --no-fetch || true
  exit 0
fi

step "Pushing"
run git push origin main "v$v"
repo="https://github.com/Lin8x/FluidNettest"
ok "Pushed v$v. GitHub Actions is building it now."

if (( wait )) && have gh && gh auth status >/dev/null 2>&1; then
  step "Waiting for the release build (Ctrl+C to stop waiting; the build keeps going)"
  run_id=""
  for _ in $(seq 1 30); do
    run_id="$(gh run list --workflow release.yml --branch "v$v" --limit 1 --json databaseId -q '.[0].databaseId' 2>/dev/null || true)"
    [[ -n "$run_id" ]] && break
    sleep 5
  done
  if [[ -n "$run_id" ]] && gh run watch "$run_id" --exit-status --interval 30; then
    ok "Release published: $repo/releases/tag/v$v"
    echo "  Docker:  docker pull ghcr.io/lin8x/fluidnettest:$v"
  else
    echo; "$ROOT/scripts/status.sh" || true
    die "The release build failed or could not be followed: $repo/actions/workflows/release.yml"
  fi
else
  echo "  Follow the build: $repo/actions/workflows/release.yml"
  echo "  When it finishes: $repo/releases/tag/v$v"
fi

echo
"$ROOT/scripts/status.sh" || true
exit
}
