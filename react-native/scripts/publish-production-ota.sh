#!/usr/bin/env bash
# Publish a production EAS Update that installed Release binaries can actually receive.
#
# Why this exists: app.json uses runtimeVersion.policy=fingerprint. `eas update`
# hashes *this machine's* project. Cloud Agents / CI often compute a different
# fingerprint than the Mac that ran install-ios-release.sh. Publishing that new
# fingerprint is a silent no-op on devices — the update exists on Expo but phones
# never download it.
#
# Default app is Echo: pin the publish to apps/echo/ota-target-runtimes.json.
# Pass --app threads or --app assets to pin to that app's ota-target-runtimes.json.
# Each update is published once per distinct iOS runtime listed there, so every
# installed iPhone receives it. Pass --current-fingerprint only after installing
# a new Release binary from this same tree and updating that app's
# ota-target-runtimes.json.

set -euo pipefail

WORKSPACE_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

MESSAGE=""
APP="${APP:-echo}"
USE_CURRENT_FINGERPRINT=0

usage() {
  cat <<'EOF'
Usage: ./scripts/publish-production-ota.sh --message "short description" [--app echo|threads|assets|diary|forge] [--current-fingerprint]

  --message TEXT            Required. Shown on the Expo dashboard / OTA notifier.
  --app echo|threads|assets|diary|forge Which Expo app to publish. Default: echo.
                            `pnpm update:production` stays Echo.
  --current-fingerprint     Publish under this machine's fingerprint. Only after a
                            new Release binary was installed from this same tree,
                            and that app's ota-target-runtimes.json was updated to match.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --message)
      MESSAGE="${2:-}"
      shift 2
      ;;
    --app)
      APP="${2:-}"
      shift 2
      ;;
    --current-fingerprint)
      USE_CURRENT_FINGERPRINT=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "error: unknown arg: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ "$APP" != "echo" && "$APP" != "threads" && "$APP" != "assets" && "$APP" != "diary" && "$APP" != "forge" ]]; then
  echo "error: --app must be echo, threads, assets, diary, or forge (got '$APP')" >&2
  exit 2
fi

ROOT="$WORKSPACE_ROOT/apps/$APP"
cd "$ROOT"
TARGETS_FILE="$ROOT/ota-target-runtimes.json"

if [[ -z "$MESSAGE" ]]; then
  echo "error: --message is required" >&2
  usage >&2
  exit 2
fi

# pnpm dlx, not npx: this workspace pins packageManager to pnpm, and npm 11
# refuses to run npx here (EBADDEVENGINES).
EAS=(pnpm dlx eas-cli@latest)

if [[ "$USE_CURRENT_FINGERPRINT" -eq 1 ]]; then
  echo "==> Publishing with this machine's fingerprint (--current-fingerprint)"
  echo "    Reminder: update ota-target-runtimes.json to these hashes after install."
  echo "    warning: this reaches ONLY phones built from this machine's fingerprint."
  echo "    Other phones listed in ota-target-runtimes.json will not get this update."
  exec "${EAS[@]}" update \
    --channel production \
    --environment production \
    --message "$MESSAGE" \
    --non-interactive
fi

if [[ ! -f "$TARGETS_FILE" ]]; then
  cat >&2 <<EOF
error: missing $TARGETS_FILE

Refusing to publish under this machine's fingerprint (phones would ignore it).
Record the iOS/Android runtime hashes from the installed Release binary in that
file, then re-run. See SETUP_GUIDE.md — Over-the-air updates.
EOF
  exit 1
fi

# Prints one hash per line. "android" is a single hash. "ios" is a map of
# per-phone entries ({"<deviceKey>": {"hash": "..."}}); a plain string or list
# (older formats) is still accepted. Output is de-duplicated, order kept.
# Second arg "required" exits non-zero when the platform has no real hash.
# An empty Android hash is allowed: that app has no Release Android install,
# so the publish stays iOS-only instead of inventing a fingerprint.
read_targets() {
  local platform="$1"
  local required="${2:-required}"
  python3 - "$TARGETS_FILE" "$platform" "$required" <<'PY'
import json, sys
path, platform, required = sys.argv[1], sys.argv[2], sys.argv[3]
data = json.loads(open(path).read())
value = data.get(platform)
if isinstance(value, str):
    raw = [value]
elif isinstance(value, list):
    raw = value
elif isinstance(value, dict):
    raw = [v.get("hash") if isinstance(v, dict) else v for v in value.values()]
else:
    raw = []
hashes = []
for h in raw:
    if isinstance(h, str) and h.strip() and not h.startswith("<") and h.strip() not in hashes:
        hashes.append(h.strip())
if not hashes:
    if required == "required":
        raise SystemExit(f"error: ota-target-runtimes.json missing a real {platform} hash")
    raise SystemExit(0)
print("\n".join(hashes))
PY
}

IOS_RUNTIMES=()
while IFS= read -r line; do
  [[ -n "$line" ]] && IOS_RUNTIMES+=("$line")
done < <(read_targets ios required)
[[ "${#IOS_RUNTIMES[@]}" -gt 0 ]] || exit 1
ANDROID_RUNTIME="$(read_targets android optional | head -1 || true)"

echo "==> Target runtimes from ota-target-runtimes.json (installed binaries)"
for rt in "${IOS_RUNTIMES[@]}"; do
  echo "    ios=$rt"
done
if [[ -n "$ANDROID_RUNTIME" ]]; then
  echo "    android=$ANDROID_RUNTIME"
else
  echo "    android=(none — publishing iOS only)"
fi

# Only skip pinning when there is a single iOS target and *both* platforms
# already match the installed binaries. Matching iOS alone is not enough —
# Cloud Agents often share the iOS hash while Android differs; publishing
# "normally" then lands Android under a fingerprint phones ignore.
fingerprint_hash() {
  local platform="$1"
  "${EAS[@]}" fingerprint:generate --platform "$platform" --environment production --json --non-interactive 2>/dev/null \
    | python3 -c 'import json,sys; r=sys.stdin.read(); i=r.find("{"); print(json.loads(r[i:]).get("hash",""))' \
    || true
}

CURRENT_IOS="$(fingerprint_hash ios)"
CURRENT_ANDROID="$(fingerprint_hash android)"

if [[ -n "$ANDROID_RUNTIME" \
   && "${#IOS_RUNTIMES[@]}" -eq 1 \
   && -n "$CURRENT_IOS" && "$CURRENT_IOS" == "${IOS_RUNTIMES[0]}" \
   && -n "$CURRENT_ANDROID" && "$CURRENT_ANDROID" == "$ANDROID_RUNTIME" ]]; then
  echo "==> This machine's iOS + Android fingerprints already match the targets — publishing normally"
  exec "${EAS[@]}" update \
    --channel production \
    --environment production \
    --message "$MESSAGE" \
    --non-interactive
fi

if [[ -n "$CURRENT_IOS" ]]; then
  echo "    this machine ios fingerprint: $CURRENT_IOS"
fi
if [[ -n "$CURRENT_ANDROID" && "$CURRENT_ANDROID" != "$ANDROID_RUNTIME" ]]; then
  echo "warning: this machine android fingerprint ($CURRENT_ANDROID) != target ($ANDROID_RUNTIME)"
fi
echo "         Pinning publish to ota-target-runtimes.json so installed phones receive the update."

cp app.json app.json.ota-bak
cleanup() {
  if [[ -f app.json.ota-bak ]]; then
    mv app.json.ota-bak app.json
  fi
}
trap cleanup EXIT

pin_runtimes() {
  python3 - "$1" "$2" <<'PY'
import json, sys
from pathlib import Path
ios_rt, android_rt = sys.argv[1], sys.argv[2]
path = Path("app.json.ota-bak")
data = json.loads(path.read_text())
expo = data["expo"]
expo.pop("runtimeVersion", None)
expo.setdefault("ios", {})["runtimeVersion"] = ios_rt
if android_rt:
    expo.setdefault("android", {})["runtimeVersion"] = android_rt
Path("app.json").write_text(json.dumps(data, indent=2) + "\n")
PY
}

# One publish per distinct iOS runtime. The first publish also carries
# Android when a real Android hash is recorded; the rest are iOS-only so
# Android gets exactly one update. No Android hash means iOS only.
total="${#IOS_RUNTIMES[@]}"
i=0
for ios_rt in "${IOS_RUNTIMES[@]}"; do
  i=$((i + 1))
  if [[ "$i" -eq 1 && -n "$ANDROID_RUNTIME" ]]; then
    platform="all"
  else
    platform="ios"
  fi
  echo "==> Publish $i/$total: ios=$ios_rt (platform: $platform)"
  pin_runtimes "$ios_rt" "$ANDROID_RUNTIME"
  "${EAS[@]}" update \
    --channel production \
    --environment production \
    --platform "$platform" \
    --message "$MESSAGE" \
    --non-interactive
done

echo "==> Restored app.json fingerprint policy"
cleanup
trap - EXIT

echo "Done ($total iOS runtime(s)). Force-quit the Release app twice to download + apply."
