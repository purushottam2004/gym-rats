# Threads

Expo app for keeping track of parallel work. A role is a hat you turn on or off. A thread is a piece of work with a status and a plain-text log. Threads can contain child threads.

Above the Threads list, a dropdown ticks which roles to show (the roles that are on, by default), beside Working and Done ticks.

Swipe a thread right to mark it Done; swipe a done thread left to reopen it. The Threads list shows child threads as a collapsible tree.

The Today tab lists overdue threads, threads due today, and today's events.

The Calendar tab holds your own events: month view, timed or all-day, daily to yearly repeats, and reminders on the phone. On the phone it also shows, read-only, the events from the calendars added in the phone's settings (Google, Outlook, iCloud). Nothing is written back, and web shows only your own events. Editing or deleting a repeating event changes every date.

Sign-in is the shared Forge screen (`@rn/ui`), the same email and password as Echo and Assets. Each account sees only its own roles, threads, and events, stored in the shared Supabase project.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/threads/.env   # fill Supabase + backend URLs
pnpm --filter threads start
# or: pnpm start:threads
```

Metro for Threads defaults to port **8082** so it can run beside Echo on **8081**.

## Dynamic Island (primary role)

Threads can show the **primary** active role on the Lock Screen and Dynamic Island via `expo-widgets` Live Activities. That needs the `expo-widgets` native target — a **new Release binary** after the plugin lands. JS-only OTAs cannot enable it on an older install. After `install-ios-release.sh --app threads`, commit the updated `ota-target-runtimes.json`.

## Web on Vercel

Set the project Root Directory to `react-native/apps/threads`. [`vercel.json`](./vercel.json) matches Echo: `expo export -p web`, output `dist`, and a rewrite of `/:path*` to `/`.

## Install a Release build on an iPhone

Same path as Echo: a production-mode binary with JS embedded, wired to the Expo Update `production` channel. Needs Xcode signing, Developer Mode, and `apps/threads/.env` pointed at hosted Supabase (not `127.0.0.1`).

```bash
# from repo root, phone plugged in
./react-native/scripts/install-ios-release.sh --app threads

# or from react-native/
pnpm ios:release-device:threads
```

If several phones are paired, pass `--device <UDID>`. The script writes this phone’s runtime hash into [`ota-target-runtimes.json`](./ota-target-runtimes.json). Commit that file. Later JS updates:

```bash
pnpm --filter threads update:production --message "short description"
```

`pnpm update:production` (no filter) still publishes **Echo**. Threads fingerprints are not in Echo’s `ota-target-runtimes.json`.

That publish uses the EAS **production** environment, not the local `.env` file. `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` have to exist on the Threads Expo project for that environment, or the update opens with a missing-env screen. The local `.env` is what the Release install bakes in.
