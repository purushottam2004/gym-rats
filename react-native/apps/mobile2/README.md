# Mobile2

Second Expo app in the `react-native/` workspace (template twin of frontend `web2`).

Shares `@rn/auth` and `@rn/api` with `echo` | Echo(Echo). Product screens stay in each app.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/mobile2/.env   # fill Supabase + backend URLs
pnpm --filter mobile2 start
# or: pnpm start:mobile2
```

Metro for mobile2 defaults to port **8082** so it can run beside `echo` | Echoon **8081**.
