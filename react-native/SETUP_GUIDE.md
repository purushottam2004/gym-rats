# React Native setup

Repo-wide order: [../SETUP_GUIDE.md](../SETUP_GUIDE.md). This app calls the same Supabase project and FastAPI server as the web app and the Kotlin app. Start those first.

Lint, type-check, and the host-rewrite unit test need only Node.js and pnpm. A simulator is for running the UI.

## Prerequisites

| Tool | When you need it | How |
| --- | --- | --- |
| Node.js ≥ 22.13 | Always | `brew install node` if `node -v` is older |
| pnpm 11.17 | Always | Same pin as `frontend/`. This package's `packageManager` field asks for 11.17.0 |
| Xcode 26.4 or newer | iOS simulator | Mac App Store, not Homebrew. Then Xcode → Settings → Locations → Command Line Tools, and Settings → Components → iOS simulator |
| JDK 17 | Android emulator or a native Android build | `brew install --cask zulu@17` if `java -version` is not already 17. Set `JAVA_HOME` to that JDK |
| Android Studio | Android emulator | `brew install --cask android-studio` |

Watchman is not required on Expo SDK 56 or newer. CocoaPods is not required. Expo compiles iOS with the Xcode project it generates.

### Android SDK

Android Studio's default SDK location is `$HOME/Library/Android/sdk`. The Kotlin app's guide installs a command-line SDK at `$HOME/android-sdk`. Use one SDK, and point `ANDROID_HOME` at it. That SDK needs:

- Android SDK Platform 37 (Expo SDK 58 `compileSdkVersion`)
- Android SDK Build-Tools
- Android Emulator, plus one virtual device
- Android SDK Platform-Tools (`adb`)

Add this to `~/.zshrc`, using the path of the SDK you actually have:

```bash
export JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$JAVA_HOME/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools
```

If your JDK or SDK lives somewhere else, change those two paths. `adb` should run in a new terminal.

Expo web (`pnpm web`) does not need Xcode or Android Studio.

## App configuration

pnpm workspace with Expo apps under [`apps/`](./apps/) (`echo`, `threads`, `assets`) and shared packages under [`packages/`](./packages/).

```bash
cd react-native
pnpm install
cp .env.example apps/echo/.env
cp .env.example apps/threads/.env   # only if you run Threads
cp .env.example apps/assets/.env    # only if you run Assets
```

Expo loads `.env` from the app directory (`apps/echo`, `apps/threads`, or `apps/assets`). Set `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `supabase/.env`. Keep the service-role key out of these files.

The mics on **Lifts** (next to Add a set) and **Diet** (between Add food and View Catalog) need the `add_set_from_voice` / `add_intake_from_voice` Edge Functions and `OPENAI_API_KEY` in `supabase/.env` (see [../supabase/SETUP_GUIDE.md](../supabase/SETUP_GUIDE.md)). Microphone permission is configured via the `expo-audio` plugin in `apps/echo/app.json`. After adding that native module, use a development build (`pnpm ios` / `pnpm android`), not Expo Go alone if the module is missing there.

| Where the app runs | Host in `.env` |
| --- | --- |
| iOS simulator, Expo web | `127.0.0.1` (the example file) |
| Android emulator | `127.0.0.1` is fine. The app rewrites it to `10.0.2.2` on Android only |
| Physical phone on the same network | This computer's LAN address, in both URL variables |

Local Supabase and FastAPI are `http://`. The app config allows cleartext traffic on Android and local networking on iOS so a development build can reach them. Expo Go uses its own network settings.

## Commands

From `react-native/`:

```bash
pnpm start                 # echo on Metro :8081
pnpm start:echo
pnpm start:threads         # Threads on Metro :8082
pnpm start:assets          # Assets on Metro :8083
pnpm --filter echo start
pnpm --filter threads start
pnpm ios                   # echo
pnpm android               # echo
pnpm web                   # echo web
```

`pnpm start` opens Metro for **echo**. From that terminal, press `i` for the iOS simulator, `a` for the Android emulator, or `w` for the browser. Expo web for echo listens on port **8081**; Threads defaults to **8082**; Assets defaults to **8083**. Vite stays on `5173`. FastAPI stays on `8080`.

### Install Release build on a physical iPhone

Builds a production-mode (`Release`) binary of **echo** (Echo) with JS embedded (no Metro) and installs it on the connected phone. The binary is wired to the Expo Update **`production`** channel (`apps/echo/app.json` → `updates.requestHeaders.expo-channel-name`), so later `pnpm update:production` OTAs can apply when the runtime fingerprint matches. Needs Xcode signing, Developer Mode on the phone, and `apps/echo/.env` pointed at hosted Supabase (not `127.0.0.1`).

```bash
# from repo root
./react-native/scripts/install-ios-release.sh

# optional: fast-forward main first
./react-native/scripts/install-ios-release.sh --pull

# or from react-native/
pnpm ios:release-device
```

If several phones are paired, pass one UDID: `--device <UDID>` or `DEVICE_UDID=<UDID>`. Keep the phone unlocked during install/launch.

The script keeps an existing `apps/<app>/ios` folder. It runs `expo prebuild --no-clean`, which updates Expo.plist (production channel, updates enabled) inside that project. `pod install` then only reconciles changes, and Xcode rebuilds incrementally. Do not delete `ios` before installing. A missing `ios` folder is created on the first run.

**After every Release install (mandatory):** update [`apps/echo/ota-target-runtimes.json`](./apps/echo/ota-target-runtimes.json) with this binary’s runtime fingerprints, then commit that file. Production OTA publishes pin to those hashes; if the JSON lacks the hash of the phone you just installed, new `pnpm update:production` OTAs never reach it.

**Several iPhones (different Macs):** two Macs building the same commit can produce different iOS fingerprints. So `"ios"` in that JSON is a map with **one entry per installed iPhone** (`{"<deviceKey>": {"hash": "…"}}`), and `pnpm update:production` publishes each update once per distinct iOS hash (Android once). Installing on one phone adds or replaces only that phone’s entry; other phones keep theirs and keep receiving OTAs. Delete an entry only when that phone no longer runs this binary (an extra entry just costs one extra publish).

```bash
# from react-native/apps/echo/ — after a successful device install
npx eas-cli@latest fingerprint:generate --platform ios --environment production --json --non-interactive
# copy the "hash" into ota-target-runtimes.json → "ios" → "<this phone's key>" → "hash"
# (same for android after an Android Release install → "android")
```

`./scripts/install-ios-release.sh` writes this phone’s entry in that JSON automatically when the install finishes (key `iphone-<first 10 chars of sha256(UDID)>`, or `OTA_DEVICE_KEY=<name>` to choose one; falls back to the local `expo-updates` fingerprint when `eas-cli` is not logged in). Still commit the change so agents and CI pin to every phone actually in use.

### Install Threads Release on a physical iPhone

Same script, other app. It builds **threads** (not Echo), embeds JS, and wires the binary to Threads’ own Expo Update `production` channel (`apps/threads/app.json`). Fingerprints go in [`apps/threads/ota-target-runtimes.json`](./apps/threads/ota-target-runtimes.json), not Echo’s file. Needs `apps/threads/.env` pointed at hosted Supabase.

```bash
./react-native/scripts/install-ios-release.sh --app threads
# or from react-native/
pnpm ios:release-device:threads
```

Publish later JS with `pnpm update:production:threads --message "…"`. `pnpm update:production` remains Echo. An empty `android` hash means there is no Threads Release Android install yet, so that publish is iOS-only.

### Install Assets Release on a physical iPhone

Same script, other app. It builds **assets** (not Echo or Threads), embeds JS, and wires the binary to Assets’ own Expo Update `production` channel (`apps/assets/app.json`). Fingerprints go in [`apps/assets/ota-target-runtimes.json`](./apps/assets/ota-target-runtimes.json). Needs `apps/assets/.env` pointed at hosted Supabase.

```bash
./react-native/scripts/install-ios-release.sh --app assets
# or from react-native/
pnpm ios:release-device:assets
```

Publish later JS with `pnpm update:production:assets --message "…"`. `pnpm update:production` remains Echo. An empty `android` hash means there is no Assets Release Android install yet, so that publish is iOS-only.

## Over-the-air updates (EAS Update)

JS and asset changes can ship to an already-installed iOS/Android binary without a store reinstall. Native module, permission, or Expo SDK changes still need a new binary.

When a production (or preview) build downloads an OTA update, the app shows a **local** notification (“Echo update ready” / “Echo updated”) and reloads into the new JS. That uses `expo-notifications` with remote/APNs push disabled (`enableRemoteNotifications: false`). The same module powers **Habit reminders** (first time + optional repeats while incomplete). Allow notifications when the OS prompts. Reminder **time picking** uses `@react-native-community/datetimepicker` (iOS spinner with AM/PM when the device is 12-hour; Android clock dialog).

Habit reminder sync keeps only a short every-N window and the soonest fires under a shared cap (iOS allows ~64 pending local notifications across the whole app). On Habits, the bell left of each row mutes reminders for **that calendar day only** (device-local); it does not change the habit’s remind settings. Android needs `SCHEDULE_EXACT_ALARM` in the Release binary for wall-clock DATE triggers to fire on time — that permission is declared in `app.json` and requires a **new native build**, not OTA alone.

The Release binary also prelinks a broad set of common Expo / community native modules (haptics, clipboard, sharing, camera, location, calendar, biometrics, video, webview, reanimated, etc.) so later features that only *call* those APIs can ship by OTA without another install. Adding a **new** native package (or changing plugins / permissions) still needs a new binary and an updated `apps/echo/ota-target-runtimes.json`.

Repo config is in place under `apps/echo/` (`expo-updates`, `eas.json` `preview` / `production` channels, `runtimeVersion.policy: fingerprint`, `updates.url`, `extra.eas.projectId`, Expo `owner`). The project is linked on Expo as `@purushottamdafures-team/blankslate-react-native`. Re-run `eas init` / `update:configure` only if you recreate the Expo project or move ownership.

### Production OTA — match the phone’s runtime (mandatory)

`runtimeVersion.policy: fingerprint` means a phone only downloads an update whose runtime hash equals the hash baked into that binary. `eas update` computes the hash on **the machine that runs the command**. A Cloud Agent, CI runner, or another laptop often gets a **different** hash than the Mac that ran `./scripts/install-ios-release.sh`, even when only JS changed. Publishing that new hash looks successful on the Expo dashboard and **never reaches the phone**.

**Always** publish production OTAs with:

```bash
pnpm update:production --message "describe the change"
```

That script reads [`apps/echo/ota-target-runtimes.json`](./apps/echo/ota-target-runtimes.json) and pins the publish to those iOS/Android hashes, publishing once per distinct iOS hash so every installed iPhone gets the update. **Whenever you install a new Release binary**, update that JSON to the new fingerprints (see [Install Release build](#install-release-build-on-a-physical-iphone)) and commit it **before** the next production OTA.

Threads uses the same script with `--app threads` (`pnpm update:production:threads`). It pins to [`apps/threads/ota-target-runtimes.json`](./apps/threads/ota-target-runtimes.json). Do not publish a Threads JS change with the Echo command.

Assets uses the same script with `--app assets` (`pnpm update:production:assets`). It pins to [`apps/assets/ota-target-runtimes.json`](./apps/assets/ota-target-runtimes.json). Do not publish an Assets JS change with the Echo or Threads command.

Web (`v2logs` / Vercel) does **not** use Expo Update — ship web via the Vercel production deploy from `main`.

### First preview binary + publish

1. Build a binary that includes the update URL (simulator preview is enough to try OTA; no Apple Developer Program required for the `preview` profile's iOS simulator builds):

   ```bash
   npx eas-cli@latest build --platform ios --profile preview
   ```

   Device / App Store / internal-distribution device builds need an Apple Developer Program membership and interactive credential prompts the first time (Apple ID, team, certificates/profiles).
2. Publish a JS update:

   ```bash
   pnpm update:preview -- --message "describe the change"
   ```

   Force-quit and reopen the preview build up to twice to download and apply it.

### Re-link (only if needed)

From `react-native/`, with Expo auth (`eas login` or `EXPO_TOKEN`):

```bash
npx eas-cli@latest init --non-interactive
pnpm update:configure
```

That refreshes `extra.eas.projectId` and `updates.url` in `app.json`. Commit those fields.

### So a Cloud Agent can finish linking / publishing

Add an Expo access token as a Cursor Cloud Agent **environment secret** named `EXPO_TOKEN` ([create a token](https://expo.dev/accounts/[account]/settings/access-tokens)). With that secret present, an agent can run `eas init`, `eas update:configure`, and production OTAs via `pnpm update:production` without `eas login`. Do not paste the token into chat.

Agents must **not** run raw `npx eas-cli update --channel production` unless `ota-target-runtimes.json` already matches this machine or they pass `--current-fingerprint` after a new binary install. Prefer `pnpm update:production --message "…"`.

## Verify: login → Hello

With Supabase and the backend already running:

1. Start this app and open one target (`i`, `a`, or `w`).
2. Sign in with a seeded user:

   | Email | Password |
   | --- | --- |
   | `seed_user@gmail.com` | `password123` |
   | `test@example.com` | `password123` |

3. On the home screen, press **Hello**.
4. You should see JSON like:

   ```json
   {
     "message": "hello",
     "authenticated": true,
     "user": { "id": "...", "email": "seed_user@gmail.com" }
   }
   ```

If Hello fails with a network error on the Android emulator, confirm the backend is on port `8080` and `DEPLOYMENT_ENV=LOCAL` in `backend/.env`. A physical phone cannot use `127.0.0.1`.
