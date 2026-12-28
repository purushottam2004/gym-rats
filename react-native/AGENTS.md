This directory is the Expo **workspace** inside the monorepo (`apps/echo`, `apps/threads`, `apps/assets`, `apps/diary`, `apps/forge`, `packages/*`). Repo-wide rules still apply: [../AGENTS.md](../AGENTS.md). Use pnpm from this directory (`pnpm --filter echo exec expo install …`, `pnpm start`). Do not edit `../frontend` or the Kotlin app at `../android`. A generated `android/` or `ios/` folder under `apps/<app>/` is Expo's native project, not the Kotlin app.

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
pnpm --filter echo exec expo install <package>  # ALWAYS — resolves SDK-compatible versions
pnpm start                  # echo Metro
pnpm start:echo
pnpm start:threads          # Threads on :8082
pnpm start:assets           # Assets on :8083
pnpm lint                   # eslint 9 across apps + packages
pnpm type-check
pnpm test                   # node:test for pure helpers. No simulator
pnpm --filter echo exec expo-doctor
pnpm --filter echo exec expo install --fix
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in each app's `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/` (or in `packages/`).
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

### Production OTA (mandatory for agent JS/asset fixes)

Root **[../AGENTS.md](../AGENTS.md)** also requires this. This app uses `runtimeVersion.policy: fingerprint`. Publishing `eas update` from a Cloud Agent often creates a **new** fingerprint that installed phones do not have, so the OTA never applies.

1. Land the JS/asset change on **`origin/main` first** (agents push to `main` only — no PR).
2. Then from this directory run **only** `pnpm update:production --message "…"` (wraps `scripts/publish-production-ota.sh`).
3. That script **must** pin to the hashes in [`apps/echo/ota-target-runtimes.json`](./apps/echo/ota-target-runtimes.json) — the runtime fingerprints of the Release binaries currently installed on phones. Do not invent hashes; do not use this machine’s `fingerprint:generate` as the publish target. Threads is a different Expo project: install with `./scripts/install-ios-release.sh --app threads`, record hashes in [`apps/threads/ota-target-runtimes.json`](./apps/threads/ota-target-runtimes.json), and publish with `pnpm update:production:threads`. Assets is another Expo project: install with `./scripts/install-ios-release.sh --app assets`, record hashes in [`apps/assets/ota-target-runtimes.json`](./apps/assets/ota-target-runtimes.json), and publish with `pnpm update:production:assets`. `pnpm update:production` stays Echo.
4. **Forbidden:** bare `eas update --channel production` (or any publish under the agent box fingerprint). Phones silently ignore it.
5. **After every Release install**, update that JSON to the new binary’s fingerprints and commit it to `main` (the install script writes that phone’s iOS entry; you still commit). `"ios"` holds one entry per installed iPhone — never collapse it to a single hash, or the other phones stop receiving OTAs. Do not publish OTAs against a stale JSON.
6. Never treat a green Expo “Published!” as success until the publish used those pinned target runtimes (or you intentionally rebuilt the binary and updated the JSON).
7. Web / Vercel is not Expo OTA — do not expect `eas update` to change `v2logs` or other web hosts.
8. Do not tell the user a mobile JS fix shipped until step 2 succeeded, or say explicitly that OTA was not run and why.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Do not delete an existing `apps/<app>/ios` folder. `scripts/install-ios-release.sh` runs `expo prebuild --platform ios --no-install --no-clean`, which updates Expo.plist in place and leaves Pods installed. `expo prebuild` without `--no-clean` deletes `ios` and the next Release install reinstalls CocoaPods and recompiles native code from scratch.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
