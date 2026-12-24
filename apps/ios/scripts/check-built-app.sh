#!/bin/sh
# Checks a built tvseries.app for what App Store Connect refuses without, and
# that a Release build never carries the demo.
#
#   scripts/check-built-app.sh <path/to/tvseries.app> [--release]
set -eu

app=${1:?usage: check-built-app.sh <path/to/tvseries.app> [--release]}
release=${2:-}
fail() { echo "error: $*" >&2; exit 1; }

manifest="$app/PrivacyInfo.xcprivacy"
[ -f "$manifest" ] || fail "$app has no PrivacyInfo.xcprivacy at its root"
[ "$(plutil -extract NSPrivacyTracking raw "$manifest")" = false ] || fail "the privacy manifest declares tracking"
plutil -extract NSPrivacyAccessedAPITypes xml1 -o - "$manifest" | grep -q "<string>CA92.1</string>" \
  || fail "the privacy manifest lacks the reason CA92.1"
# The system boot time is another API with a required reason, which the
# manifest doesn't give: `ContinuousClock` says how long ago
if find "$app" -type f \( -name tvseries -o -name '*.dylib' \) -exec strings - {} + | grep -qx systemUptime; then
  fail "the app reads the system's boot time (systemUptime)"
fi

info="$app/Info.plist"
[ "$(plutil -extract ITSAppUsesNonExemptEncryption raw "$info")" = false ] \
  || fail "ITSAppUsesNonExemptEncryption isn't NO"

if [ "$release" = --release ]; then
  [ ! -e "$app/contract" ] || fail "a Release build carries the demo's answers"
fi

echo "ok: $app"
