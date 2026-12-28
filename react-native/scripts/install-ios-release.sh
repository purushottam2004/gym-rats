#!/usr/bin/env bash
# Build a Release binary wired to the Expo Update *production*
# channel, and install it on a connected physical iPhone.
# Keeps an existing ios/ folder (expo prebuild --no-clean). Do not delete it.
# Default app is Echo. Pass --app threads, assets, diary, or forge for the others.
# No Metro — JS is embedded; later `eas update --channel production`
# (or pnpm update:production) can OTA into this install when the
# runtime fingerprint matches.
#
# Usage (from anywhere):
#   ./react-native/scripts/install-ios-release.sh
#   ./react-native/scripts/install-ios-release.sh --app threads
#   ./react-native/scripts/install-ios-release.sh --app assets
#   ./react-native/scripts/install-ios-release.sh --pull
#   ./react-native/scripts/install-ios-release.sh --device 00008120-...
#   DEVICE_UDID=00008120-... ./react-native/scripts/install-ios-release.sh
#
# Prerequisites:
#   - Xcode installed; Apple Development signing identity available
#   - iPhone plugged in (or paired), unlocked, Developer Mode on
#   - react-native/apps/<app>/.env with hosted EXPO_PUBLIC_SUPABASE_* values
#   - app.json updates.requestHeaders.expo-channel-name = production
#   - pnpm 11.17 (see packageManager in package.json)
set -euo pipefail

PULL=0
APP="${APP:-echo}"
DEVICE_ARG="${DEVICE_UDID:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --pull) PULL=1; shift ;;
    --app)
      APP="${2:-}"
      if [[ -z "$APP" ]]; then
        echo "error: --app needs echo, threads, assets, diary, or forge" >&2
        exit 1
      fi
      shift 2
      ;;
    --device)
      DEVICE_ARG="${2:-}"
      if [[ -z "$DEVICE_ARG" ]]; then
        echo "error: --device needs a UDID" >&2
        exit 1
      fi
      shift 2
      ;;
    -h|--help)
      sed -n '2,17p' "$0"
      exit 0
      ;;
    *)
      echo "error: unknown arg: $1 (try --help)" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
RN_DIR="$(cd "$WORKSPACE_ROOT/apps/$APP" && pwd)"
REPO_ROOT="$(cd "$WORKSPACE_ROOT/.." && pwd)"

if [[ -d /Applications/Xcode.app/Contents/Developer ]]; then
  export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
fi

die() { echo "error: $*" >&2; exit 1; }

# Default echo so existing `pnpm ios:release-device` installs stay on Echo.
if [[ "$APP" != "echo" && "$APP" != "threads" && "$APP" != "assets" && "$APP" != "diary" && "$APP" != "forge" ]]; then
  die "--app must be echo, threads, assets, diary, or forge (got '$APP')"
fi
if [[ ! -d "$RN_DIR" ]]; then
  die "missing app directory: $RN_DIR"
fi

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "missing command: $1"
}

list_physical_iphones() {
  local json_out
  json_out="$(mktemp)"
  if xcrun devicectl list devices --json-output "$json_out" >/dev/null 2>&1; then
    python3 - "$json_out" <<'PY'
import json, sys
path = sys.argv[1]
try:
    data = json.load(open(path))
except Exception:
    raise SystemExit(0)
devices = data.get("result", {}).get("devices") or data.get("devices") or []
for d in devices:
    props = d.get("deviceProperties") or {}
    hw = d.get("hardwareProperties") or {}
    conn = d.get("connectionProperties") or {}
    name = props.get("name") or d.get("name") or "?"
    udid = hw.get("udid") or props.get("udid") or d.get("identifier") or ""
    dtype = str(hw.get("deviceType") or props.get("deviceType") or "")
    blob = f"{dtype} {name}".lower()
    if "simulat" in blob:
        continue
    if "iphone" not in blob and not str(udid).startswith("0000"):
        continue
    state = conn.get("tunnelState") or conn.get("pairingState") or ""
    print(f"{udid}\t{name}\t{state}")
PY
    rm -f "$json_out"
    return
  fi
  rm -f "$json_out"

  xcrun xctrace list devices 2>/dev/null | python3 -c '
import re, sys
for line in sys.stdin:
    if "iPhone" not in line or "(Simulator)" in line:
        continue
    m = re.search(r"\(([0-9A-Fa-f-]+)\)\s*$", line)
    if not m:
        continue
    name = re.sub(r" \(.*", "", line.strip())
    print(f"{m.group(1)}\t{name}")
'
}

pick_device() {
  if [[ -n "$DEVICE_ARG" ]]; then
    echo "$DEVICE_ARG"
    return
  fi

  local lines
  lines="$(list_physical_iphones | sed '/^$/d' || true)"
  if [[ -z "$lines" ]]; then
    die "no physical iPhone found. Plug it in, unlock it, tap Trust, enable Developer Mode, then retry (or pass --device <UDID> / DEVICE_UDID=...)."
  fi

  local count
  count="$(printf '%s\n' "$lines" | wc -l | tr -d ' ')"
  if [[ "$count" -gt 1 ]]; then
    echo "Multiple iPhones found:" >&2
    printf '%s\n' "$lines" | awk -F'\t' '{print "  " NR ") " $2 "  (" $1 ")"}' >&2
    die "pass --device <UDID> or DEVICE_UDID=<UDID>"
  fi

  printf '%s\n' "$lines" | awk -F'\t' 'NR==1 {print $1}'
}

DISPLAY_NAME="$(python3 - "$RN_DIR/app.json" <<'PY'
import json, sys
cfg = json.load(open(sys.argv[1]))
print((cfg.get("expo") or {}).get("name") or "App")
PY
)"
NATIVE_PROJECT="$DISPLAY_NAME"

echo "==> $DISPLAY_NAME iOS Release install"
echo "    project: $RN_DIR"

require_cmd pnpm
require_cmd xcrun
require_cmd python3

if [[ "$PULL" -eq 1 ]]; then
  echo "==> git pull origin main"
  git -C "$REPO_ROOT" checkout main
  git -C "$REPO_ROOT" pull --ff-only origin main
fi

ENV_FILE="$RN_DIR/.env"
[[ -f "$ENV_FILE" ]] || die "missing $ENV_FILE — copy .env.example and set hosted EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"

if grep -Eq '^EXPO_PUBLIC_SUPABASE_URL=https?://127\.0\.0\.1' "$ENV_FILE"; then
  die ".env still points Supabase at 127.0.0.1 — a phone cannot reach that. Use your hosted https://<ref>.supabase.co URL."
fi
if ! grep -Eq '^EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=.+' "$ENV_FILE"; then
  die ".env is missing EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
fi

# Local Release builds only receive OTAs if the production channel is
# embedded (EAS Build profiles set this automatically; expo run:ios does not).
if ! grep -q '"expo-channel-name"' "$RN_DIR/app.json" || ! grep -q '"production"' "$RN_DIR/app.json"; then
  die "app.json must set updates.requestHeaders.expo-channel-name to production for OTA"
fi
python3 - "$RN_DIR/app.json" <<'PY' || die "app.json expo-channel-name must be production"
import json, sys
cfg = json.load(open(sys.argv[1]))
headers = (cfg.get("expo") or {}).get("updates") or {}
headers = headers.get("requestHeaders") or {}
channel = headers.get("expo-channel-name")
if channel != "production":
    raise SystemExit(1)
print(f"    OTA channel: {channel}")
PY

echo "==> pnpm install (workspace root)"
(
  cd "$WORKSPACE_ROOT"
  CI=true pnpm install
)

DEVICE="$(pick_device)"
[[ -n "$DEVICE" ]] || die "empty device UDID"
echo "==> target device: $DEVICE"

# Keep an existing ios/ project. `expo prebuild` without --no-clean deletes it
# ("Clearing ios"), which throws away Pods and forces a full native rebuild.
# --no-clean still applies app.json and config plugins, including Expo.plist
# (updates URL + production channel). A missing ios/ directory is created.
echo "==> expo prebuild (ios, keep existing native project)"
(
  cd "$RN_DIR"
  pnpm exec expo prebuild --platform ios --no-install --no-clean
)
PLIST_PRE="$RN_DIR/ios/$NATIVE_PROJECT/Supporting/Expo.plist"
if [[ ! -f "$PLIST_PRE" ]]; then
  PLIST_PRE="$(find "$RN_DIR/ios" -name Expo.plist 2>/dev/null | head -1 || true)"
fi
if [[ -z "${PLIST_PRE:-}" || ! -f "$PLIST_PRE" ]]; then
  die "Expo.plist missing after prebuild"
fi
if [[ -f "$PLIST_PRE" ]]; then
  enabled="$(/usr/libexec/PlistBuddy -c 'Print :EXUpdatesEnabled' "$PLIST_PRE" 2>/dev/null || echo false)"
  channel="$(/usr/libexec/PlistBuddy -c 'Print :EXUpdatesRequestHeaders:expo-channel-name' "$PLIST_PRE" 2>/dev/null || true)"
  [[ "$enabled" == "true" ]] || die "Expo.plist EXUpdatesEnabled is not true after prebuild"
  [[ "$channel" == "production" ]] || die "Expo.plist channel is '$channel' (want production)"
  echo "    Expo.plist OK (enabled=$enabled, channel=$channel)"
fi

echo "==> pod install"
(
  cd "$RN_DIR/ios"
  pod install
)
# Precompiled Expo frameworks link the prebuilt React.framework. If pod install
# fell back to compiling React Native from source (its artifact probe on
# repo.reactnative.dev failed or was intercepted), the app either dies at launch
# or loads two React copies and every Expo view (expo-image, expo-video) is
# "not registered". Do not wrap or stub curl to skip downloads.
if ! grep -q "React-Core-prebuilt" "$RN_DIR/ios/Podfile.lock"; then
  die "pod install chose to build React Native from source (no React-Core-prebuilt in Podfile.lock). Expo views would break. Check network access to repo.reactnative.dev and re-run."
fi

echo "==> expo run:ios (Release, production channel, no Metro)"
RUN_LOG="$(mktemp)"
set +e
(
  cd "$RN_DIR"
  pnpm exec expo run:ios \
    --device "$DEVICE" \
    --configuration Release \
    --no-bundler
) 2>&1 | tee "$RUN_LOG"
RUN_STATUS="${PIPESTATUS[0]}"
set -e
if [[ "$RUN_STATUS" -ne 0 ]]; then
  # A locked phone still receives the .app. Launch is the step that fails.
  # Keep going so this install's fingerprint is recorded.
  if grep -q "Build Succeeded" "$RUN_LOG" && grep -q "device is locked" "$RUN_LOG"; then
    echo "warning: binary installed, but the phone is locked so it did not launch. Unlock it and open the app."
  else
    rm -f "$RUN_LOG"
    die "expo run:ios failed (exit $RUN_STATUS)"
  fi
fi
rm -f "$RUN_LOG"

# Confirm native project kept the channel after prebuild/run
PLIST="$RN_DIR/ios/$NATIVE_PROJECT/Supporting/Expo.plist"
if [[ ! -f "$PLIST" ]]; then
  PLIST="$(find "$RN_DIR/ios" -name Expo.plist 2>/dev/null | head -1 || true)"
fi
if [[ -n "${PLIST:-}" && -f "$PLIST" ]]; then
  if /usr/libexec/PlistBuddy -c 'Print :EXUpdatesRequestHeaders:expo-channel-name' "$PLIST" 2>/dev/null | grep -qx production; then
    echo "==> Expo.plist channel OK: production"
  else
    echo "warning: Expo.plist missing expo-channel-name=production — OTA may not attach" >&2
  fi
fi

echo "==> Updating ota-target-runtimes.json (mandatory after every Release install)"
TARGETS_FILE="$RN_DIR/ota-target-runtimes.json"
IOS_HASH="$(
  cd "$RN_DIR"
  npx --yes eas-cli@latest fingerprint:generate --platform ios --environment production --json --non-interactive 2>/dev/null \
    | python3 -c 'import json,sys; r=sys.stdin.read(); i=r.find("{"); print(json.loads(r[i:]).get("hash",""))' \
    || true
)"
if [[ -z "$IOS_HASH" || "$IOS_HASH" == "null" ]]; then
  # The binary's runtime version is computed locally by expo-updates at build
  # time, so the local CLI is a valid fallback when eas-cli is not logged in.
  IOS_HASH="$(
    cd "$RN_DIR"
    pnpm exec expo-updates fingerprint:generate --platform ios 2>/dev/null \
      | python3 -c 'import json,sys; r=sys.stdin.read(); i=r.find("{"); print(json.loads(r[i:]).get("hash",""))' \
      || true
  )"
  [[ -n "$IOS_HASH" && "$IOS_HASH" != "null" ]] && echo "    (eas-cli fingerprint unavailable; used local expo-updates fingerprint)"
fi
# Per-phone key: a short hash of the UDID (no raw device id in the repo).
# Override with OTA_DEVICE_KEY=<name> to pick a readable key.
DEVICE_KEY="${OTA_DEVICE_KEY:-iphone-$(printf '%s' "$DEVICE" | shasum -a 256 | cut -c1-10)}"
if [[ -z "$IOS_HASH" || "$IOS_HASH" == "null" ]]; then
  echo "warning: could not generate iOS fingerprint — add ios.$DEVICE_KEY to $TARGETS_FILE by hand before the next OTA" >&2
else
  UPDATED_BY="install-ios-release.sh on $(hostname -s 2>/dev/null || hostname) $(date -u +%Y-%m-%d)"
  python3 - "$TARGETS_FILE" "$IOS_HASH" "$UPDATED_BY" "$DEVICE_KEY" "$DISPLAY_NAME" <<'PY'
import datetime, json, sys
from pathlib import Path
path = Path(sys.argv[1])
ios_hash, updated_by, device_key, app_name = sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]
data = {}
if path.is_file():
    data = json.loads(path.read_text())
ios = data.get("ios")
# Migrate older single-hash / list formats into the per-phone map.
if isinstance(ios, str) and ios.strip():
    ios = {"legacy-iphone": {"hash": ios.strip()}}
elif isinstance(ios, list):
    ios = {f"legacy-iphone-{n + 1}": {"hash": h} for n, h in enumerate(ios) if isinstance(h, str) and h.strip()}
elif not isinstance(ios, dict):
    ios = {}
today = datetime.date.today().isoformat()
ios[device_key] = {"hash": ios_hash, "updatedAt": today, "updatedBy": updated_by}
data["ios"] = ios
data.setdefault("android", "")
data["updatedAt"] = today
data["updatedBy"] = updated_by
data.setdefault(
    "_comment",
    "Runtime versions embedded in installed Release binaries. "
    "Publish production OTAs against these hashes (scripts/publish-production-ota.sh --app "
    + app_name.lower()
    + "). \"ios\" maps one key per installed iPhone to that phone's runtime hash. "
    "After EVERY Release install, install-ios-release.sh adds/replaces that phone's entry. "
    "Do not invent hashes.",
)
path.write_text(json.dumps(data, indent=2) + "\n")
print(f"    wrote ios.{device_key}={ios_hash}")
others = [k for k in ios if k != device_key]
if others:
    print(f"    other iPhones still targeted: {', '.join(others)} (remove any that no longer run {app_name})")
print(f"    commit {path} so production OTAs reach this phone too")
PY
fi

if [[ "$APP" == "echo" ]]; then
  PUBLISH_CMD="cd react-native && pnpm update:production --message '...'"
else
  PUBLISH_CMD="cd react-native && pnpm --filter $APP update:production --message '...'"
fi

echo
echo "Done. Unlock the phone and open $DISPLAY_NAME."
echo "OTA: this binary listens on Expo channel 'production'."
echo "Publish JS updates with: $PUBLISH_CMD"
echo "Fingerprint must match (runtimeVersion policy: fingerprint) or the update is skipped."
echo "Commit react-native/apps/$APP/ota-target-runtimes.json after this install (script added/updated this phone's iOS entry; other phones keep theirs)."
echo "If iOS blocks launch: Settings → General → VPN & Device Management → trust your Apple Development cert."
