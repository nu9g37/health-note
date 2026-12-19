# Health Note

Personal blood pressure tracking web app built with Next.js App Router and Supabase.

> For personal record keeping only and not medical advice. Consult a doctor if your readings are high or abnormal.

## Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents`, `partialPrefetching`) & React 19
- **Language & Styling:** TypeScript, Tailwind CSS v4 (`IBM Plex Sans Thai` for UI, default system monospace stack for `--font-mono`)
- **Backend:** Supabase (Auth, Postgres with RLS, private Storage bucket `bp-images`)
- **Validation:** Zod v4

## Features

- **Authentication:** Email/password sign up, sign in, forgot/reset password with separate recovery vs. authenticated session checks, and safe internal redirects
- **Dashboard (`/dashboard`):** Log systolic, diastolic, optional pulse, timestamp, and optional monitor photo (client-side compression + camera/file picker on mobile) alongside the latest 5 records
- **History (`/history`):** Server-side filtering (status, date range with timezone offset, image presence), sorting (date, BP, pulse), pagination, edit/delete dialogs, and full-size signed image preview
- **Trends (`/trends`):** Session-guarded placeholder route ready for charts and summary statistics
- **Settings (`/settings`):** Account email display, light/dark theme toggle synced with system preference, and sign out

## Project Structure

```text
src/
  actions/        Server Actions (auth, BP log CRUD)
  app/
    (auth)/       Sign in, sign up, forgot/reset password pages
    (app)/        Authenticated shell: dashboard, history, trends, settings
    auth/         Callback and email confirmation route handlers
    api/          Reserved directories for export and keep-alive cron
  components/     Auth forms, BP form/table/controls/dialogs, layout, UI primitives
  lib/            Auth/session helpers, BP classification/queries/storage/image helpers, Zod schemas
  proxy.ts        Request proxy for session refresh and route protection
supabase/
  migrations/     SQL schema, RLS policies, and private storage bucket setup
tests/            Zero-dependency unit tests using Node's built-in test runner
```

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and fill in your Supabase project values:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
   # Canonical origin for auth email links and redirects outside localhost
   NEXT_PUBLIC_SITE_URL=
   ```

   Server-side origin resolution also accepts `SITE_URL` if set.

3. **Apply Supabase migrations**

   Run the SQL files in `supabase/migrations/` in order against your Supabase project:

   - `0001_create_blood_pressure_logs.sql`
   - `0002_add_image_to_blood_pressure_logs.sql`

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm test` — Run unit tests in `tests/` (uses Node's built-in `node:test`, TypeScript stripping, and `module.registerHooks` — requires Node.js 22.15+ / 24+)

Type checking can be run with `npx tsc --noEmit`.
