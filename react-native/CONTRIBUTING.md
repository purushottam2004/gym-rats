# Contributing to the React Native workspace

Repo-wide rules: [../CONTRIBUTING.md](../CONTRIBUTING.md). Setup: [SETUP_GUIDE.md](./SETUP_GUIDE.md). Tests: [TESTING.md](./TESTING.md).

## Before you push

From `react-native/` (runs every app + package):

```bash
pnpm lint
pnpm type-check
pnpm test
```

`pnpm test` is a Node unit test. It does not need a simulator, Supabase, or the backend.

## Shipping JS without a new binary

Use Expo Update for JS/asset-only fixes on **echo**. After the one-time link in [SETUP_GUIDE.md](./SETUP_GUIDE.md#over-the-air-updates-eas-update):

```bash
pnpm update:preview --message "short description"
# or (production — required path for agents and humans)
pnpm update:production --message "short description"
```

`pnpm update:production` runs [`scripts/publish-production-ota.sh`](./scripts/publish-production-ota.sh). It **pins** the publish to the iOS/Android hashes in [`apps/echo/ota-target-runtimes.json`](./apps/echo/ota-target-runtimes.json) (what installed Release phones already have). Do **not** call bare `eas update --channel production` from a Cloud Agent / CI box — that machine’s fingerprint is usually different, so Expo accepts the update and phones silently ignore it.

**Agents:** after pushing JS/asset fixes to `main`, running this OTA is mandatory before calling the mobile change shipped (see root [../AGENTS.md](../AGENTS.md)). The publish target is always the hashes already in `apps/echo/ota-target-runtimes.json` — never a fingerprint generated on the agent VM.

**Whenever you install a Release binary** (local `install-ios-release.sh` / `pnpm ios:release-device`, or an EAS device build you put on a phone), update that app’s `ota-target-runtimes.json` and **commit it to `main`**. Echo’s file is [`apps/echo/ota-target-runtimes.json`](./apps/echo/ota-target-runtimes.json). Threads (`install-ios-release.sh --app threads` / `pnpm ios:release-device:threads`) writes [`apps/threads/ota-target-runtimes.json`](./apps/threads/ota-target-runtimes.json). Assets (`install-ios-release.sh --app assets` / `pnpm ios:release-device:assets`) writes [`apps/assets/ota-target-runtimes.json`](./apps/assets/ota-target-runtimes.json). Forge (`install-ios-release.sh --app forge` / `pnpm ios:release-device:forge`) writes [`apps/forge/ota-target-runtimes.json`](./apps/forge/ota-target-runtimes.json). The install script adds/updates **that phone’s** iOS entry for you (other phones’ entries stay, so they keep receiving OTAs); confirm the file changed and include it in the same push. Do not leave the JSON pointing at an old install — later OTAs will publish “successfully” and phones will ignore them. `pnpm update:production` is Echo. Threads JS updates are `pnpm update:production:threads`. Assets JS updates are `pnpm update:production:assets`. Forge JS updates are `pnpm update:production:forge`.

Then either publish with those pinned hashes (`pnpm update:production --message "…"`) or, only from the same tree that built the binary, `pnpm update:production --message "…" --current-fingerprint`.

If you change native deps, plugins, permissions, or the Expo SDK, bump/build a new binary instead — `runtimeVersion.policy: fingerprint` will not match the old install.

## One screen, one implementation

Echo, Threads, and Assets share one visual language. A control that shows up in more than one app lives in [`packages/ui`](./packages/ui) (`@rn/ui`). The app passes its data and callbacks. The package owns the layout, type, and colors.

`ProfileAccount` is the profile settings block: one grouped card for Light / Dark / System, the selected row in Echo’s accent fill with “Selected”, then an account card whose last row is Sign out, then the email under that card. Echo adds Nutrient goals as a row on that same card. Threads and Assets use the block with no extra rows. A private copy of those radios, or a separate Sign out button, is the bug the shared package exists to prevent.

`ForgeLogin` is the sign-in screen for all three apps. A wide window plays three beats on the left — Echo’s day, a Threads role turning on, an Assets balance — and keeps email, password, and Sign in on the right. A narrow window uses a shorter stage that hides while a field is focused. The form does not restyle when the beat changes. **Forgot password** stays on that same chrome: `ForgeLogin` collects the email, `@rn/auth` calls `resetPasswordForEmail`, and each app’s `reset-password` route uses `ForgeSetPassword` after the recovery link. Do not add a private forgot-password form in one app.

When a screen already exists in another app, use the shared component. When the shared component does not exist yet, add it to `@rn/ui` and switch every app that shows it in the same change. Echo is the reference for this chrome.

Toasts and confirm dialogs are shared too. An app renders `ToastHost` and `ConfirmHost` once at its root, then calls `showToast` or `askConfirm`. Each app's `lib/confirm.ts` uses the in-app dialog on web and keeps the system alert on a phone.

`@rn/ui` stays on React Native primitives already in the installed Release binaries. A new native module there would not reach phones until every app is rebuilt.

## Where to change code

- **Echo product screens** → `apps/echo/src/app/`
- **Threads** → `apps/threads/src/app/`
- **Assets** → `apps/assets/src/app/`
- **Diary** → `apps/diary/src/app/`
- **Forge** (multi-product shell) → `apps/forge/src/app/` plus [`packages/forge-products`](./packages/forge-products) (`@rn/forge-products`); product bodies in [`packages/product-*`](./packages/)
- **Diary product (shared)** → [`packages/product-diary`](./packages/product-diary) (`@rn/product-diary`); `apps/diary` and Forge `product/diary/*` are thin route stubs only
- **Shared profile and settings chrome** → `packages/ui` (`@rn/ui`)
- **Shared Supabase session / client** → `packages/auth` (`@rn/auth`); apps may re-export for stable local import paths
- **Shared FastAPI client / host rewrite** → `packages/api` (`@rn/api`)
- **Echo-only widgets** → `apps/echo/src/components/`

Do not import `frontend/packages/ui` or `frontend/packages/auth`. Those packages use the DOM and Vite env vars. Share the Supabase project and the FastAPI contract, not the components.

Do not add an `ios/` or `android/` directory by hand under an app. Expo generates them. The repository-root `android/` app is the Kotlin client and is a different project.

## Branches & PRs

**Agents:** ignore human branch prefixes. Per root [../AGENTS.md](../AGENTS.md), commit and push to **`main` only**, then run `pnpm update:production` for Echo JS/asset fixes (pinned to [`apps/echo/ota-target-runtimes.json`](./apps/echo/ota-target-runtimes.json)). Threads uses `pnpm update:production:threads`. Assets uses `pnpm update:production:assets`. Forge uses `pnpm update:production:forge`. Do not open a PR to land agent work.

**Humans:** follow monorepo [../CONTRIBUTING.md](../CONTRIBUTING.md) (`feature/*`, `bugs/*`, `chore/*`) unless you own releases and are pushing to `main` / `stage` on purpose.
