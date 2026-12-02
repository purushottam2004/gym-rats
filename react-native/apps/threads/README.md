# Threads

Second Expo app in the `react-native/` workspace (template twin of frontend `web2`).

Shares `@rn/auth` and `@rn/api` with Echo. Product screens stay in each app.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/threads/.env   # fill Supabase + backend URLs
pnpm --filter threads start
# or: pnpm start:threads
```

Metro for Threads defaults to port **8082** so it can run beside Echo on **8081**.
