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

# Without it a message arrives with no picture, and nothing says why
picture="$app/PlugIns/MessagePicture.appex/Info.plist"
[ -f "$picture" ] || fail "$app has no MessagePicture.appex"
[ "$(plutil -extract NSExtension.NSExtensionPointIdentifier raw "$picture")" = com.apple.usernotifications.service ] \
  || fail "MessagePicture.appex isn't a notification service extension"
for key in CFBundleVersion CFBundleShortVersionString; do
  [ "$(plutil -extract $key raw "$picture")" = "$(plutil -extract $key raw "$info")" ] \
    || fail "MessagePicture.appex and the app differ in $key"
done

if [ "$release" = --release ]; then
  [ ! -e "$app/contract" ] || fail "a Release build carries the demo's answers"
fi

echo "ok: $app"
