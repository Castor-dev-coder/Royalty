# Royalty Hair & Nails Studio

One system, three apps in this repo:

| App | Path | Dev port | Role |
|---|---|---|---|
| Customer site | `frontend/user` | 5173 | Public catalogue, reviews, team, accounts (sign-in only) |
| Back office | `frontend/admin` | 5174 | Owner/manager/staff operations: appointments, payments, staff, services, accounts |
| Backend API | `backend` | 3000 | Express + Prisma over Supabase PostgreSQL |

## Start here

- **Agents and new developers:** read [`AGENTS.md`](AGENTS.md) (rules + codebase map), then [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
- **API contracts:** [`docs/API.md`](docs/API.md)
- **Backend setup, payments, database gotchas:** [`docs/BACKEND.md`](docs/BACKEND.md)

## Quick start

```sh
# backend (needs backend/.env — see docs/BACKEND.md)
cd backend && npm install && npm run dev

# customer site
cd frontend/user && npm install && npm run dev        # http://127.0.0.1:5173

# back office (pick a free port; 5173 is taken by the customer site)
cd frontend/admin && npm install && npx vite --host 127.0.0.1 --port 5174
```

Both frontends talk to `VITE_API_URL` (default `http://localhost:3000`).
To run the UIs without the backend, point `VITE_API_URL` at any mock that
serves the shapes in `docs/API.md` (the repo's suites mock at the client
boundary; there is no mock adapter in the shipped apps).

## Verify

```sh
cd frontend/user  && npm test && npm run lint && npm run build
cd frontend/admin && npm test && npm run build        # build runs tsc first
cd backend        && npm test                         # see docs/BACKEND.md
```

## Conventions (details in AGENTS.md)

- Backend enforces authn/authz; the frontends never trust client-sent roles, prices, or statuses.
- Customer accounts are dormant until online booking launches (the nav
  button says so); back-office roles remain ADMIN/MANAGER/STAFF.
- Staff use the same back office as managers/owner, limited to Appointments + Attendance.
- Design: warm paper/ink + champagne gold, Cormorant Garamond display + Jost UI.
