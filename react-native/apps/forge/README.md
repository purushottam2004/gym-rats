# Forge

**Forge** is the single-install container for Echo, Threads, Assets, and Diary on one phone (useful when Apple's free developer profile limits sideloaded apps).

## How code is shared

- Product UIs will live in workspace packages (e.g. `@rn/product-echo`) and mount inside Forge via thin `expo-router` stubs — **not** copies pasted into this app.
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

Link EAS Update before the first production OTA:

```bash
cd react-native/apps/forge
pnpm update:configure
# then eas init if needed
```

Production OTA: `pnpm update:production:forge --message "…"` from `react-native/` (pins to `ota-target-runtimes.json`).

## Next steps (implementation)

1. ~~Extract Diary into `@rn/product-diary`~~ — done; Forge opens `/product/diary` with the same package as standalone Diary.
2. Repeat for Threads, Assets, Echo (`@rn/product-threads`, etc.).
3. Grow Forge `app.json` plugins to the union of hosted products' native needs.