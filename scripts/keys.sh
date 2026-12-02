#!/usr/bin/env bash
# Creates the release signing keys once, on your own computer, and stores them as GitHub secrets.
# Private keys go only into GitHub's encrypted secrets and one encrypted offline backup file:
#   ~/Lin8x-signing-backup/fluidnettest/fluidnettest-signing-backup-<date>.tar.gpg
# You type the backup passphrase yourself in gpg's own prompt; this script never sees, prints or
# logs it. Keys are made in a temporary folder that is wiped at the end. Run it again any time:
# keys that already exist (as GitHub secrets) are kept.
#
#   ./scripts/keys.sh            create what's missing, upload secrets, write the public keys
#   ./scripts/keys.sh --check    only report which keys and secrets exist
#
# It creates:
#   1. the OpenPGP release key      signs SHA256SUMS (SHA256SUMS.asc); every installer and the
#                                    in-app updater check it          -> docs/release-key.asc
#   2. the updater key (minisign)   Tauri's built-in updater signature -> src-tauri/updater.pub
#   3. the Android signing keystore  signs FluidNettest.apk; must never change, or installed apps
#                                    can't update                      -> docs/android-cert.sha256
#
# Needs: gpg, gh (signed in with access to the repo), node/npm, and keytool (any Java JDK).
# Afterwards commit the public files it lists and copy the backup file somewhere safe.
source "$(dirname "$0")/_lib.sh"

NAME="FluidNettest Releases"
EMAIL="lin8x.github@gmail.com"
REPO="Lin8x/FluidNettest"
check_only=0
[[ "${1:-}" == "--check" ]] && check_only=1
[[ "${1:-}" == -h || "${1:-}" == --help ]] && { sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0; }

for t in gpg gh node keytool openssl; do have "$t" || die "$t is not installed. See ./scripts/doctor.sh"; done
gh auth status >/dev/null 2>&1 || die "Sign in to GitHub first: gh auth login"
secrets="$(gh secret list --repo "$REPO" --json name -q '.[].name' 2>/dev/null)" || die "Can't read the secrets of $REPO. You need admin access."
has_secret() { grep -qx "$1" <<<"$secrets"; }
# Secrets are queued and uploaded only after the encrypted backup is written, so a key never
# exists in GitHub without an offline copy.
queued=()
put_secret() { printf '%s' "$2" > "$backup/secret.$1"; queued+=("$1"); }
upload_secrets() { for n in "${queued[@]}"; do gh secret set "$n" --repo "$REPO" < "$backup/secret.$n" >/dev/null && ok "secret $n saved"; done; }
pass() { openssl rand -base64 33 | tr -d '\n/+=' | head -c 40; }

# Working folder for private material: in memory when possible, wiped on exit.
tmpbase=/tmp; [[ -d /dev/shm && -w /dev/shm ]] && tmpbase=/dev/shm
backup="$(mktemp -d "$tmpbase/fnt-keys.XXXXXX")"; chmod 700 "$backup"
wipe() { find "$backup" -type f -exec sh -c 'command -v shred >/dev/null && shred -u "$1" || rm -f "$1"' _ {} \; 2>/dev/null; rm -rf "$backup"; }
trap wipe EXIT
dest="$HOME/Lin8x-signing-backup/fluidnettest"
made=0

step "1. OpenPGP release key"
if has_secret RELEASE_GPG_PRIVATE_KEY; then
  ok "already in GitHub secrets (kept)"
elif (( check_only )); then
  warn "missing"
else
  export GNUPGHOME="$backup/gnupg"; mkdir -p "$GNUPGHOME"; chmod 700 "$GNUPGHOME"
  gpass="$(pass)"
  gpg --batch --pinentry-mode loopback --passphrase "$gpass" --quick-gen-key "$NAME <$EMAIL>" ed25519 sign never
  fpr="$(gpg --with-colons --list-keys "$EMAIL" | awk -F: '/^fpr/ {print $10; exit}')"
  gpg --armor --export "$fpr" > "$ROOT/docs/release-key.asc"
  echo "$fpr" > "$ROOT/docs/release-key.fingerprint"
  spaced="$(sed -E 's/(.{4})/\1 /g; s/ $//; s/^((.{4} ){5})/\1 /' <<<"$fpr")"
  sed -i.bak -e "s/FINGERPRINT-PENDING-NOSPACE/$fpr/g" -e "s/FINGERPRINT-PENDING/$spaced/g" "$ROOT/docs/verify.md" "$ROOT/SECURITY.md" "$ROOT/README.md" && rm -f "$ROOT"/docs/verify.md.bak "$ROOT"/SECURITY.md.bak "$ROOT"/README.md.bak
  gpg --batch --pinentry-mode loopback --passphrase "$gpass" --armor --export-secret-keys "$fpr" > "$backup/release-key-private.asc"
  printf '%s\n' "$gpass" > "$backup/release-key-passphrase.txt"
  cp "$GNUPGHOME/openpgp-revocs.d/$fpr.rev" "$backup/release-key-revocation.rev" || die "No revocation certificate was made"
  made=1
  put_secret RELEASE_GPG_PRIVATE_KEY "$(cat "$backup/release-key-private.asc")"
  put_secret RELEASE_GPG_PASSPHRASE "$gpass"
  ok "fingerprint $fpr"
  publish_fpr="$fpr"
fi

step "2. Updater key (Tauri / minisign)"
if has_secret TAURI_SIGNING_PRIVATE_KEY; then
  ok "already in GitHub secrets (kept)"
elif (( check_only )); then
  warn "missing"
else
  upass="$(pass)"
  npx --yes @tauri-apps/cli signer generate --ci -p "$upass" -w "$backup/updater.key" -f >/dev/null
  cp "$backup/updater.key.pub" "$ROOT/src-tauri/updater.pub"
  printf '%s\n' "$upass" > "$backup/updater-key-passphrase.txt"
  put_secret TAURI_SIGNING_PRIVATE_KEY "$(cat "$backup/updater.key")"
  put_secret TAURI_SIGNING_PRIVATE_KEY_PASSWORD "$upass"
  made=1
fi

step "3. Android signing keystore"
if has_secret ANDROID_KEYSTORE_BASE64; then
  ok "already in GitHub secrets (kept)"
elif (( check_only )); then
  warn "missing"
else
  apass="$(pass)"
  ks="$backup/fluidnettest-release.jks"
  keytool -genkeypair -keystore "$ks" -storetype PKCS12 -alias fluidnettest -keyalg RSA -keysize 4096 \
    -validity 36500 -storepass "$apass" -keypass "$apass" -dname "CN=$NAME, O=FluidNettest" >/dev/null
  printf '%s\n' "$apass" > "$backup/android-keystore-passphrase.txt"
  keytool -list -v -keystore "$ks" -storepass "$apass" -alias fluidnettest \
    | awk '/SHA256:/ {print $2; exit}' > "$ROOT/docs/android-cert.sha256"
  put_secret ANDROID_KEYSTORE_BASE64 "$(base64 < "$ks" | tr -d '\n')"
  put_secret ANDROID_KEYSTORE_PASSWORD "$apass"
  put_secret ANDROID_KEY_ALIAS fluidnettest
  ok "certificate SHA-256 $(cat "$ROOT/docs/android-cert.sha256")"
  made=1
fi

(( check_only )) && exit 0

if (( made )); then
  step "Encrypted offline backup"
  mkdir -p "$dest"; chmod 700 "$dest"
  out="$dest/fluidnettest-signing-backup-$(date +%Y%m%d-%H%M%S).tar.gpg"
  cat > "$backup/README.txt" <<TXT
FluidNettest signing keys backup ($(date -u +%Y-%m-%dT%H:%MZ))
release-key-private.asc + release-key-passphrase.txt  OpenPGP release key (signs SHA256SUMS)
release-key-revocation.rev                           revokes it if it's ever lost or leaked
updater.key + updater-key-passphrase.txt             Tauri updater (minisign) key
fluidnettest-release.jks + android-keystore-passphrase.txt  Android keystore, alias fluidnettest
To restore: gpg -d <this file> | tar -x
TXT
  echo "gpg now asks you for a backup passphrase (twice). Choose a long one and keep it in your"
  echo "password manager. It isn't stored anywhere, and the backup can't be opened without it."
  # No --batch/--passphrase: gpg's pinentry asks you directly.
  unset GNUPGHOME
  tar -C "$backup" --exclude gnupg --exclude 'secret.*' -cf - . \
    | gpg --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 --no-symkey-cache -o "$out" \
    || die "The backup wasn't written, so nothing was uploaded and the new keys were discarded. Run it again."
  chmod 600 "$out"
  ok "backup written"
  step "Uploading to GitHub secrets"
  upload_secrets
fi

if [[ -n "${publish_fpr:-}" ]]; then
  step "Publishing the public key"
  GNUPGHOME="$backup/gnupg" gpg --keyserver hkps://keys.openpgp.org --send-keys "$publish_fpr" \
    && ok "uploaded to keys.openpgp.org; it emails $EMAIL one link to confirm" \
    || warn "couldn't reach keys.openpgp.org; upload docs/release-key.asc at https://keys.openpgp.org/upload"
fi

step "Done"
echo "Commit the public halves:"
echo "  git add docs/release-key.asc docs/release-key.fingerprint docs/android-cert.sha256 src-tauri/updater.pub docs/verify.md SECURITY.md"
echo
if (( made )); then
  warn "Your encrypted backup is: $out"
  echo "  Copy it somewhere safe and offline (a USB drive, a second cloud). It has the private keys,"
  echo "  their passphrases and the revocation certificate. The temporary key folder has been wiped."
fi
