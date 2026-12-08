# Threads

Expo app for keeping track of parallel work. A role is a hat you turn on or off. A thread is a piece of work with a status and a plain-text log. Threads can contain child threads.

Sign-in is the same gym-rats email and password screen as Echo. Each account sees only its own roles and threads, stored in the shared Supabase project.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/threads/.env   # fill Supabase + backend URLs
pnpm --filter threads start
# or: pnpm start:threads
```

Metro for Threads defaults to port **8082** so it can run beside Echo on **8081**.
