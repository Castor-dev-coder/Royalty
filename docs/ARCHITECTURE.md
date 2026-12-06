# Architecture — Royalty Hair & Nails Studio

This is the map. For endpoints see `API.md`; for backend operations see
`BACKEND.md`; for contribution rules see `../AGENTS.md`.

## System shape

```
                         ┌────────────────────────────┐
  Customer browser ─────▶│ frontend/user  (5173)      │
                         │ React + Vite + Tailwind    │
                         └─────────────┬──────────────┘
                                       │  VITE_API_URL
  Staff browser ────────▶┌─────────────┴──────────────┐
                         │ frontend/admin (5174)      │
                         │ React + TS + Vite          │
                         └─────────────┬──────────────┘
                                       ▼
                         ┌────────────────────────────┐
                         │ backend  (3000)            │
                         │ Express + TS + Prisma      │
                         └─────────────┬──────────────┘
                                       ▼
                         Supabase PostgreSQL (RLS on;
                         backend still enforces authz)
```

## Authentication model (both frontends)

Hybrid session, mirrored in `frontend/user/src/lib/api.js` and
`frontend/admin/src/api.ts`:

- Access token: **in memory only** (never localStorage).
- Refresh token: **httpOnly cookie** (`X-Auth-Mode: cookie`), rotated on use.
- On load, a non-secret hint/session record triggers one silent refresh so
  returning users never see a signed-out flash.
- 401 on a protected call → one silent refresh → one retry.
- Roles: `ADMIN` (owner), `MANAGER`, `STAFF`, `CUSTOMER`. The API is the
  authority; frontend role checks only choose what to render.
- Customer accounts are dormant while booking is unreleased: the nav
  call-to-action opens a “booking coming soon” notice instead of a sign-in
  dialog, and account pages show the same notice to signed-out visitors.
  Existing sessions still restore silently (profile/settings/sign-out work).

## frontend/user (customer site)

Entry: `src/main.jsx` → `src/App.jsx` (routes) → `components/AppShell.jsx`
(navbar/footer/auth dialog chrome stays mounted across routes).

| Area | Files |
|---|---|
| Pages | `src/pages/` — Homepage, Services, Reviews, About, Visit, Profile, Settings, ChangePassword, Privacy/Terms, NotFound |
| Shared chrome | `components/Navbar.jsx`, `Footer.jsx`, `AppShell.jsx`, `Dialog.jsx` |
| Service detail + photos | `components/ServiceDetailModal.jsx`, `lib/serviceGallery.js` (admin `imageUrl` leads, local category photos fill), `components/SafeImage.jsx` |
| Team roster | `pages/About.jsx` ← `GET /staff/team` via `lib/api.js#fetchTeam` (photo or initials; never email/phone) |
| Reviews | `pages/Reviews.jsx`, `components/ReviewsCarousel.jsx`, `lib/reviewPhotos.js`, `lib/reviewSummary.js` |
| Contact model | `lib/salon.js` is the single source for address/email/phone. Front-desk `mailto:` drafts; staff personal contacts are never published. Phone renders only when `SALON_PHONE.configured` is true. |
| Data layer | `lib/api.js` (public catalogue cached in-memory with stale-revalidate; ETag-aware appointments query lives admin-side) |
| Theme | `context/ThemeContext.jsx` (`royalty-theme`, pre-paint script in `index.html`); `.surface-paper` tokens flip with `[data-theme]` in `src/index.css` |
| Styling | `src/index.css` is one layered file: tokens + light-theme remap (top), legacy components, then the editorial layer (from `/* --- Announcement + navigation` onward, ~line 2000). **Later rules win** — edit the editorial section, not the legacy one it overrides. Page-scoped CSS: `pages/about-team.css`, `components/clients-gallery.css`, `components/ReviewRatingDistribution.css`. |

## frontend/admin (back office)

Entry: `src/main.tsx` → `src/App.tsx` (providers + routes only, ~40 lines).

| Area | Files |
|---|---|
| Shell (auth gate, sidebar, header, staff guard) | `src/components/Shell.tsx`, `src/components/SidebarStatusPanel.tsx`, `src/components/SignOutControl.tsx`, `src/components/ThemeSwitch.tsx` |
| Login | `src/components/LoginPage.tsx` (+ `BrandShowcase.tsx` photography panel) |
| Pages | `src/pages/BusinessDashboardPage.tsx`, `AppointmentPage.tsx`, `ServiceManagementPage.tsx`, `AccountManagementPage.tsx`, `StaffManagementPage.tsx`, `PaymentPage.tsx` |
| Shared page plumbing | `src/lib/adminCore.ts` — shared types (`Review`, `StaffRow`, `ServiceRecord`, …), schedule/status helpers, and the data hooks (`useReviewData`, `useAccountData`, `useStaffData`) |
| Shared modals | `src/components/Modals.tsx` (`ConfirmModal`, `ResultModal`) |
| Domain modules | `appointmentsQuery.ts` (live ETag query), `payments.ts`, `dashboard-month.ts`, `reviewPhotos.ts`, `appointmentCode.ts`, `session.ts`, `theme.tsx` |
| Attendance | `src/attendance/AttendancePanel.tsx` (role-aware: staff clock in/out, managers correct) |
| Staff access | Same shell for everyone. `STAFF_PATHS` guard in Shell: staff see only Appointments + Attendance; other URLs redirect to `/appointments`. There is no separate staff app. |
| Styling | `src/styles.css` — token layer first (`:root` light, `[data-theme='dark']`), then components in section banners. All colours resolve through tokens. |

## backend

Express + strict TypeScript + Prisma (v8 contract tooling) over Supabase.
Layering: `routes/` (HTTP + role guards + validation) → `modules/*`
service/controller → Prisma. Schemas in `src/schemas`, business rules in
`src/modules/<domain>/*.{service,controller}.ts`. See `BACKEND.md` for
setup and gotchas, `API.md` for the endpoint inventory.

Modules: accounts, appointments, attendance, audit, auth, customers,
images (Supabase storage), matching, payments (+Maya), reviews,
schedules, services, staff.

## Key flows

- **Catalogue → customer pages:** admin edits services/photos in back
  office → `GET /services` returns `imageUrl` → customer cards lead with
  it (`serviceGallery.js`), favourites fill 3 carousel slots. Suspended
  services (`isActive:false`) are filtered out customer-side too.
- **Team page:** admin staff photo/bio/role edits → `GET /staff/team`
  (public, team-visible fields only) → About cards.
- **Appointments:** created by customers (legacy flow) or front desk;
  admin list is one live ETag query (`appointmentsQuery.ts`) shared by
  dashboard + calendar; statuses RESERVED→CONFIRMED→COMPLETED/CANCELLED.
- **Payments:** GCash/Maya online proof verification + in-person
  recording in back office; quote math is server-side. See `BACKEND.md`.
- **Reviews:** customers review completed appointments; admin dashboard
  shows recent reviews with photo moderation (hide/unhide).

## Where to edit what

| Change | Start here |
|---|---|
| New customer page | `frontend/user/src/pages/` + route in `src/App.jsx` |
| Customer colours/theme | `frontend/user/src/index.css` editorial layer + `context/ThemeContext.jsx` |
| Service photos | `frontend/user/src/lib/serviceGallery.js` (lead image), `frontend/admin/src/pages/ServiceManagementPage.tsx` (upload) |
| Salon contact details | `frontend/user/src/lib/salon.js` (single source) |
| Admin page | `frontend/admin/src/pages/<Page>.tsx`; shared hooks/helpers in `src/lib/adminCore.ts` |
| Admin shell/nav/roles | `frontend/admin/src/components/Shell.tsx` |
| API shape | `docs/API.md`, then the matching `backend/src/routes/<domain>.ts` |
| DB schema | `backend/src/prisma/contract.prisma` — deliberate change only (see BACKEND.md) |
