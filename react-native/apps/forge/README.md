# Forge

**Forge** is the single-install container for Echo, Threads, Assets, and Diary on one phone (useful when Apple's free developer profile limits sideloaded apps).

## How code is shared

- Echo, Threads and Assets keep their screens in `apps/<app>/src`. Forge holds one route file per screen in `src/app/(echo)`, `(threads)` and `(assets)` that re-exports it — **not** a copy. Route groups keep the URLs the same, so no screen needs to know it is inside Forge.
- After adding or removing a screen in one of those apps, run `pnpm --filter forge routes`; `pnpm --filter forge test` fails until you do. A screen name may not repeat across apps (Profile is the one exception).
- The home screen widget (`src/widgets/ForgeAppsWidget.tsx`, medium size) links to `forge://open/<app>`. It is filled in when Forge is opened, and its icons in `assets/widget/` are 180px copies of each app's icon. Its layout, names, icons and links can go over the air; a new widget or size needs a new Release install.
- Diary lives in [`@rn/product-diary`](../../packages/product-diary) and mounts at `/product/diary`.
- A native module or permission added to Echo, Threads or Assets has to be added to Forge's `package.json` and `app.json` too.
- Catalog UI and product metadata live in [`@rn/forge-products`](../../packages/forge-products).
- Standalone apps under `apps/echo`, `apps/threads`, `apps/assets`, and `apps/diary` stay independently installable with their own EAS projects and OTA fingerprints.

## Local dev

```bash
cd react-native
cp apps/forge/.env.example apps/forge/.env   # hosted Supabase for device builds
pnpm start:forge
```

## Release install (iPhone)

```bash
./react-native/scripts/install-ios-release.sh --app forge --device <UDID>
```

Forge is linked to its own Expo project. That project needs the two public Supabase settings in its production environment; the "React Native Expo settings (Forge)" GitHub workflow checks them. Over the air reaches JavaScript and images, including the widget's layout. A new widget or size, permission or native module needs a new Release install.

Production OTA: `pnpm update:production:forge --message "…"` from `react-native/` (pins to `ota-target-runtimes.json`).
