# Backend runbook

Express + strict TypeScript + Prisma over the existing Supabase
PostgreSQL database. **The hosted database is the source of truth** —
never drop/reset/recreate it without an explicit, reviewed instruction.
RLS is enabled, but the backend still enforces authentication and
authorization on every route (see `API.md` for the role matrix).

## Run

```sh
cd backend
npm install
cp .env.example .env   # fill in; never commit .env
npm run dev
```

- Node 20+ or 22+. Port from `PORT` (default 3000).
- Env essentials: `DATABASE_URL` (session pooler, port 5432 — required
  for migrations), `DIRECT_URL`, separate `JWT_ACCESS_SECRET` /
  `JWT_REFRESH_SECRET`, `FRONTEND_URL`/CORS allowlist origins, Google
  OAuth client id, GCash/Maya settings, Supabase storage keys.
- Verify: `npm test` (unit + route tests via `tsx --test`),
  `npm run test:integration` (local DB), `npm run build` (tsc).

## Database / Prisma notes

- Data contract: `src/prisma/contract.prisma` (Prisma 8 tooling).
  Schema changes are deliberate, reviewed, and migrations-first;
  never introduce tables/columns/enums casually.
- Migrations run over the **session pooler (5432)**. The transaction
  pooler (6543) is not suitable for migrations.
- TLS: verify with the Supabase CA (`backend/certs/supabase-ca.crt`,
  gitignored) and `rejectUnauthorized: true` for direct `pg` access.
  Never print connection strings or passwords.
- Gotcha (resolved): a Postgres `numeric` column with unquoted
  `@default(0)` fails Prisma 8 migration planning
  (`JSON value must be a decimal string`); `@default("0")` plans but
  fails live verification. Only the verifiable form can be signed —
  see git history for the original UPSTREAM note.
- DECIMAL money columns: convert through the existing helpers in
  `src/lib`/`src/utils`; never float-round money in controllers.

## Known decisions & constraints (2026-10-27)

- The hosted schema produced by the earlier unapproved `db update` is
  **accepted** (matches contract; payments tables were empty). There is
  **no DB-level one-payment-per-appointment rule** — code guards only —
  and `accounts.password_hash` is nullable.
- Migration-history repair (placeholder stubs in
  `20261026T1435_google_gcash_payments`) is **deferred** and needs its
  own approval; do not rewrite migration history casually. The on-disk
  graph cannot replay the hosted marker on a fresh DB without manually
  bootstrapping four legacy tables (`user`, `users`, `post`, `posts`).
- Hosted writes require explicit authorization per operation
  (test-only rows/files with exact-ID cleanup; never schema/seed).
- Payment-proof bucket probe must use the singular storage route
  (`GET /storage/v1/bucket/:id`); the plural list route 404s and must
  not masquerade as a missing bucket (`src/modules/images/storage.ts`).

## Payments specifics

- **GCash (manual):** customers submit with proof image; staff/managers
  verify in the back office (`PATCH /payments/:id/status`). Settings
  (account number/label, QR) are ADMIN-only (`/payments/settings*`).
  Google sign-in setup: create a Web OAuth client, add the frontend
  origins (`http://localhost:5173`, `http://localhost:5174`, production
  origin), put the client ID in env — the secret is never used.
- **Maya:** checkout creates an idempotent attempt with a 15-minute
  hold; webhook is the source of truth for settlement; poll
  `/maya/:id/status` for authoritative state.
- Duplicate references and overpayments are `409` by design.
- Proof images live in a private bucket; access only via signed URLs
  with role checks (`GET /payments/:id/proof`).

## Module map

`src/routes/<domain>.ts` (HTTP, guards, validation) →
`src/modules/<domain>/*.controller.ts` → `*.service.ts` (business
rules) → Prisma. Cross-cutting: `src/middleware` (auth, validator,
rate limit), `src/errors`, `src/utils/http.ts` (cache/ETag helpers),
`src/modules/audit` (audit log writes are fire-and-forget: they must
never fail the primary operation).

## Testing

- Unit/route tests sit next to code (`*.test.ts`) and under
  `src/test/integration/`. Run the full suite before pushing backend
  changes; payment/schedule suites cover the race and overlap rules
  that are easiest to regress.
