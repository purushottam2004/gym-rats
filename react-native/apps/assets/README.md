# Assets

Expo app. The home-screen name is Assets. Sign-in is the shared Forge screen (`@rn/ui`), the same email and password as Echo and Threads.

After sign-in there are two tabs. Accounts is the condition board: every Account (a built-in kind, or a kind you add) with its quantity and what it is doing (Idle, Reserved, In use, Yielding). The top of Accounts shows the total in INR, using Rates to convert other units. Rates is where you add a conversion rate between two units. On Add account or Edit account, the plus under Kind creates a new kind, and the plus under Unit creates a new unit. The exchange icon before Add account moves quantity from one Account to another, converting with Rates when the units differ. Tap an Account to change that status, edit details, and log plus/minus Transactions. Tap a Transaction to edit its description or delete it. Domain language: [GLOSSARY.md](./GLOSSARY.md).

The iOS binary’s product name is `AssetsApp`, not `Assets`. A product named Assets collides with the bundled `assets` directory on a case-insensitive disk, and the Release bundle step fails. `plugins/withIosProductName.js` renames the binary during prebuild. `CFBundleDisplayName` stays Assets.

Each account uses the shared Supabase project.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/assets/.env   # fill Supabase + backend URLs
pnpm --filter assets start
# or: pnpm start:assets
```

Metro for Assets defaults to port **8083** so it can run beside Echo on **8081** and Threads on **8082**.

## Web on Vercel

Set the project Root Directory to `react-native/apps/assets`. [`vercel.json`](./vercel.json) matches Echo: `expo export -p web`, output `dist`, and a rewrite of `/:path*` to `/`.

## Install a Release build on an iPhone

Same path as Echo and Threads: a production-mode binary with JS embedded, wired to the Expo Update `production` channel. Needs Xcode signing, Developer Mode, and `apps/assets/.env` pointed at hosted Supabase (not `127.0.0.1`).

```bash
# from repo root, phone plugged in
./react-native/scripts/install-ios-release.sh --app assets

# or from react-native/
pnpm ios:release-device:assets
```

If several phones are paired, pass `--device <UDID>`. The script writes this phone’s runtime hash into [`ota-target-runtimes.json`](./ota-target-runtimes.json). Commit that file. Later JS updates:

```bash
pnpm --filter assets update:production --message "short description"
```

`pnpm update:production` (no filter) still publishes **Echo**. Assets fingerprints are not in Echo’s or Threads’ `ota-target-runtimes.json`.

That publish uses the EAS **production** environment, not the local `.env` file. `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` have to exist on the Assets Expo project for that environment, or the update opens with a missing-env screen. The local `.env` is what the Release install bakes in.
