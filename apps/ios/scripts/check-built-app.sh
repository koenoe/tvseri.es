#!/bin/sh
# Checks a built tvseries.app for what App Store Connect refuses without, and
# that a Release build never starts the internal console or carries the demo.
#
#   scripts/check-built-app.sh <path/to/tvseries.app> [--release]
set -eu

app=${1:?usage: check-built-app.sh <path/to/tvseries.app> [--release]}
release=${2:-}
fail() { echo "error: $*" >&2; exit 1; }

manifest="$app/PrivacyInfo.xcprivacy"
[ -f "$manifest" ] || fail "$app has no PrivacyInfo.xcprivacy at its root"
[ "$(plutil -extract NSPrivacyTracking raw "$manifest")" = false ] || fail "the privacy manifest declares tracking"
for reason in CA92.1 C617.1; do
  plutil -extract NSPrivacyAccessedAPITypes xml1 -o - "$manifest" | grep -q "<string>$reason</string>" \
    || fail "the privacy manifest lacks the reason $reason"
done

info="$app/Info.plist"
[ "$(plutil -extract ITSAppUsesNonExemptEncryption raw "$info")" = false ] \
  || fail "ITSAppUsesNonExemptEncryption isn't NO"

if [ "$release" = --release ]; then
  [ "$(plutil -extract TVSInternalConsole raw "$info")" = NO ] \
    || fail "a Release build would start the internal console"
  [ ! -e "$app/contract" ] || fail "a Release build carries the demo's answers"
fi

echo "ok: $app"
