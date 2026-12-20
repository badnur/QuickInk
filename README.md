# PrintKoro

> Upload → Pay → Print. Self-service printing kiosks and partner print shops in Bangladesh.

PrintKoro ([printkoro.com](https://printkoro.com)) lets customers upload a document from their phone, pay, and collect the print at a nearby kiosk or partner shop. The repository is still named **QuickInk**, which was the project's earlier name; you will see both names in code and database objects.

---

## Repository layout

This is a pnpm workspace with three apps plus shared database and tooling:

| Path | What it is | Runs on |
|---|---|---|
| `user-app/` | Customer website and the main API (Next.js App Router). Upload, print job creation, PayStation payments, OTP/SMS, feedback, storage cleanup cron. | `localhost:3000`, deployed to Vercel |
| `admin-app/` | Admin dashboard (Next.js). Devices, jobs, partners, pricing, analytics, audit log, feedback. Login by master PIN, JWT session cookie. | `localhost:3001`, deployed to Vercel |
| `desktop-app/` | **PrintKoro Station** (`printkoro-station`), the Electron terminal that runs on kiosks and partner shop PCs. Polls the API for jobs, downloads files from Supabase Storage and prints them. Windows only. | Installed on the shop PC |
| `supabase/` | Database schema: ordered migrations, a one-file full setup script, and seed data. | Supabase |
| `scripts/` | `scan-secrets.js` (secret scanner used in CI) and `cleanup-storage.mjs` (manual storage purge). | Node |
| `tests/` | `security.test.mjs`, the security regression suite. | Node's built-in test runner |

---

## Backend: Supabase

All persistent data lives in Supabase (Postgres, Storage and `pg_cron`). There is no MongoDB or Firebase.

- **Database**: tables for devices, print jobs, OTPs, pricing tiers, credits and subscriptions, partners, and feedback, plus RPCs such as `create_print_job`, `confirm_print` and redeem logic. Row Level Security is enabled.
- **Storage**: the `print-files` bucket (50 MB limit) holds uploaded documents. Files are deleted after printing to keep the zero-retention promise; a scheduled cleanup (`/api/cron/cleanup` and the cron set up in migration `..._storage_and_cleanup_cron.sql`) removes anything left behind.

### Setting up a Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema, either:
   - **CLI**: `supabase link --project-ref <your-ref>` then `supabase db push` (applies `supabase/migrations/` in order), or
   - **SQL editor**: paste and run `supabase/full_schema_setup.sql`, then the later migrations it does not include, then `supabase/seed.sql`.
   `supabase/run_in_supabase_sql_editor.sql` is a repair script for the storage bucket and RLS policies; run it only if uploads fail with a row-level security error.
3. Copy the project URL, the anon/publishable key and the service role key into the env files below.

---

## Environment variables

Create `user-app/.env.local` and `admin-app/.env.local`. Never commit them; CI runs a secret scanner on every push.

### `user-app/.env.local`

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side key for API routes (keep secret) |
| `ADMIN_JWT_SECRET` (falls back to `JWT_SECRET`) | Shared secret for admin-only API calls (desktop auth and credits, partners, feedback). Use the same value as the admin app. |
| `PAYSTATION_BASE_URL`, `PAYSTATION_STORE_ID`, `PAYSTATION_PASSWORD` | PayStation payment gateway |
| `SMS_API_KEY` | SMS gateway used for OTPs |
| `NEXT_PUBLIC_BASE_URL` | Public URL of the site (payment callbacks, links) |
| `NEXT_PUBLIC_TRADE_LICENSE_NO`, `NEXT_PUBLIC_TIN_NO` | Shown on receipts and legal pages |

### `admin-app/.env.local`

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `..._PUBLISHABLE_KEY`) | Supabase connection |
| `ADMIN_MASTER_PIN` | PIN for admin login |
| `ADMIN_JWT_SECRET` | Signs the admin session cookie. **Set this to a long random value (16+ characters).** If it is missing the app falls back to a secret derived from public values. |
| `NEXT_PUBLIC_USER_APP_URL` | URL of the user app |

### Desktop app

PrintKoro Station stores its settings (including `apiBaseUrl`, defaulting to `http://localhost:3000`) in `printkoro-desktop-config.json` in the Electron user-data folder. Point `apiBaseUrl` at the deployed user app in production.

---

## Getting started

Prerequisites: Node.js 20+, pnpm, and a Supabase project set up as above.

```bash
pnpm install

pnpm dev            # user-app (3000) and admin-app (3001) together
pnpm dev:user       # user-app only
pnpm dev:admin      # admin-app only
pnpm desktop:dev    # user-app API + PrintKoro Station (Electron)
```

Build: `pnpm build` (or `build:user`, `build:admin`). The desktop installer is built by the **Release Desktop App** workflow when a `v*` tag is pushed (`electron-builder --win --publish always`).

---

## Testing and CI

```bash
pnpm test:security   # node --test tests/security.test.mjs
pnpm scan:secrets    # node scripts/scan-secrets.js
```

The security suite uses Node's built-in `node:test` runner, so it needs no dependencies and no running server. It covers upload validation, rate limiting, print-job input validation, page ranges, PDF resource limits, SSRF checks for the desktop downloader, error sanitising, secure randomness, credit top-up rules, secret-scanner patterns and storage path cleanup.

Note: the suite tests copies of that logic kept inside the test file, not the app modules themselves, so it can pass while the real code has drifted (the rate limiter in `user-app/lib/rate-limiter.js` already differs). Treat it as a regression check of the intended rules.

GitHub Actions (`.github/workflows/security-audit.yml`) runs the secret scan and the security suite on every push and pull request to `main`.

See `SECURITY_AUDIT_REPORT.md` for the most recent security review.

---

## Contact

- Help: help@printkoro.com
- Support: support@printkoro.com

Copyright © 2026 PrintKoro. All rights reserved.
