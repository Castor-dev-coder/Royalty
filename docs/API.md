# API reference

Base URL: `VITE_API_URL` in both frontends (default `http://localhost:3000`).
All routes are mounted in `backend/src/server.ts`; handlers live in
`backend/src/routes/<domain>.ts` → `backend/src/modules/<domain>/`.

## Conventions

- Auth: `Authorization: Bearer <accessToken>`, except cookie-mode flows
  marked below. Access token in memory; refresh token is an httpOnly
  cookie. Cookie-mode calls send `X-Auth-Mode: cookie` (+ `X-Requested-With`
  on refresh). `rememberMe: true` extends the cookie.
- Roles: `ADMIN` (owner), `MANAGER`, `STAFF`, `CUSTOMER`. “Manager+”
  below means ADMIN or MANAGER.
- Errors: `{ message }` (plus field errors on validation failures).
  Never rely on internal DB errors reaching clients.
- Public catalogue/review/team GETs are cacheable and send `ETag`;
  the admin appointments list uses conditional requests (`If-None-Match`).
  CORS allows credentials for allowlisted origins and exposes `ETag`.

## Auth — `/auth`

| Method & path | Role | Notes |
|---|---|---|
| `POST /auth/register` | public | Exists server-side; customer UI intentionally does not call it (sign-in only) |
| `POST /auth/login` | public | `{email,password,rememberMe?}` → `{accessToken, account}` (+ refresh cookie in cookie mode) |
| `POST /auth/google` | public | Google ID token → same session shape; response may include `created` |
| `POST /auth/google/nonce` | public | Single-use nonce embedded in the Google ID token |
| `POST /auth/refresh` | cookie/body | Rotates refresh token; single-flight on clients |
| `POST /auth/logout` | any | Revokes refresh cookie |
| `GET /auth/me` | any | Current account (via accounts router conventions) |

## Accounts & customers

| Method & path | Role |
|---|---|
| `POST /accounts` | ADMIN, MANAGER (create staff/manager account) |
| `GET /accounts`, `GET /accounts/:id` | list: ADMIN/MANAGER; get: own or ADMIN/MANAGER |
| `PATCH /accounts/:id/status` | ADMIN, MANAGER (activate/deactivate) |
| `PATCH /accounts/:id/role` | ADMIN |
| `POST /accounts/:id/password` | ADMIN, MANAGER (admin-set password; used by staff credential handover) |
| `PATCH /accounts/me`, `POST /accounts/me/password` | self profile / change password |
| `GET /customers`, `POST /customers` | ADMIN, MANAGER |
| `GET /customers/me`, `GET /customers/:id`, `PATCH /customers/:id` | own or ADMIN/MANAGER |

## Catalogue (public reads, manager writes)

| Method & path | Role | Notes |
|---|---|---|
| `GET /services`, `GET /services/:id` | public (cached) | Includes `imageUrl` when uploaded |
| `GET /services/categories`, `GET /services/categories/:id` | public (cached) | |
| `POST /services`, `PATCH /services/:id` | ADMIN, MANAGER | `isActive:false` = suspended customer-side |
| `POST /services/:id/image` | ADMIN, MANAGER | Raw image body (rate-limited) |
| `POST/PATCH /services/categories` | ADMIN, MANAGER | |
| `GET /services/:id/staff`, `POST /services/:id/assign`, `DELETE /services/:id/staff/:staffId` | ADMIN, MANAGER | Staff↔service assignments |
| `GET /services/staff/me/services`, `GET /services/staff/:id/services` | STAFF own / ADMIN, MANAGER | |

## Staff & schedules

| Method & path | Role | Notes |
|---|---|---|
| `GET /staff/team` | public (cached) | Customer About roster: name, position, bio, specialties, covered roles, photo — **never email/phone** |
| `GET /staff/eligible` | CUSTOMER | `?serviceId=` matching candidates |
| `GET /staff`, `GET /staff/:id` | ADMIN, MANAGER | Directory (includes phone, access, schedules joined client-side) |
| `POST /staff`, `PATCH /staff/:id`, `PATCH /staff/me` | ADMIN/MANAGER; self for `/me` | |
| `POST /staff/:id/photo` | ADMIN, MANAGER | Raw image body |
| `GET /schedules/business-hours` | public (cached) | |
| `PATCH /schedules/business-hours` | ADMIN, MANAGER | |
| `GET /schedules/staff`, `GET /schedules/staff/me`, `GET /schedules/staff/:id` | ADMIN/MANAGER; self | |
| `POST/PATCH/DELETE /schedules/staff[/:id]` | ADMIN, MANAGER | Overlap rules enforced server-side |
| `GET /schedules/requests[/me]`, `POST /schedules/requests`, `PATCH /schedules/requests/:id/approve|reject` | mixed; approve/reject ADMIN, MANAGER | Time-off/schedule requests |

## Appointments

| Method & path | Role | Notes |
|---|---|---|
| `GET /appointments/availability`, `/availability/calendar` | public; calendar CUSTOMER | Slot computation is server-side — never trust client availability |
| `GET /appointments` | ADMIN, MANAGER | Admin list (ETag; `?page&limit`) |
| `GET /appointments/me`, `/mine`, `/me/completed` | CUSTOMER / mixed | `/mine` includes linked review |
| `GET /appointments/staff/me` | STAFF | Staff day list |
| `POST /appointments` | CUSTOMER | Create (server validates slot + price) |
| `PATCH /appointments/:id/status` | participants + staff roles per transition | RESERVED → CONFIRMED → COMPLETED; CANCELLED; completion gated on end time |
| `GET /appointments/:id` | authenticated participant/staff | |

Matching: `GET /matching?serviceIds=a,b&date=YYYY-MM-DD&startTime=HH:MM` (authenticated customer) returns eligible staff.

## Attendance — `/attendance`

| Method & path | Role | Notes |
|---|---|---|
| `POST /attendance/clock-in`, `/clock-out` | STAFF, MANAGER | `?scope=` not needed for writes |
| `GET /attendance?scope=mine\|all` | STAFF → mine only; MANAGER/ADMIN → all | Times are Asia/Manila |
| `PATCH /attendance/:id` | ADMIN, MANAGER | Corrections (managers cannot correct themselves; audited) |

## Payments — `/payments`

Amounts are always server-calculated (`GET /payments/quote/:appointmentId`).

| Method & path | Role | Notes |
|---|---|---|
| `POST /payments/:appointmentId/online` | CUSTOMER | GCash submission; proof image raw body, rate-limited |
| `POST /payments/in-person` | STAFF, MANAGER, ADMIN | Record cash/in-person receipt |
| `PATCH /payments/:id/status` | ADMIN, MANAGER | Verify/reject online proof (one-way, audited) |
| `GET /payments`, `GET /payments/activity` | ADMIN, MANAGER, STAFF | Staff activity is scoped |
| `GET /payments/mine` | CUSTOMER | Own transactions |
| `GET /payments/:id/proof` | owner / ADMIN / MANAGER / STAFF-scoped | Signed URL; never public |
| `GET/PUT /payments/settings`, `POST /payments/settings/qr` | GET: authenticated; PUT/QR: ADMIN | GCash account + QR settings |
| `POST /payments/maya/checkout` | CUSTOMER | Idempotent attempt, 15-min hold |
| `GET /payments/maya/:id/status`, `GET /payments/maya/return`, `POST /payments/maya/webhook` | authenticated / public return / webhook | Maya integration |

Duplicate payment references and overpayments return `409`.

## Reviews — `/reviews`

| Method & path | Role | Notes |
|---|---|---|
| `GET /reviews` | public (cached) | Paginated gallery + rating aggregates |
| `POST /reviews` | CUSTOMER, ADMIN, MANAGER | Exactly one target: a completed appointment, or (ADMIN/MANAGER only) a `serviceId` for a direct service review with no appointment. Shop-side reviews may carry `reviewerName`, the customer name shown publicly |
| `DELETE /reviews/:id` | ADMIN, MANAGER | Remove a review with its ratings and photo files |
| `POST /reviews/:id/photos` | CUSTOMER (owner), ADMIN, MANAGER | Raw image body, 10/hour/account, at most 5 photos per review |
| `PATCH /reviews/:id/photos/:photoId` | ADMIN, MANAGER | Hide/unhide photo (dashboard moderation) |

## Images

Uploads are raw request bodies (magic-byte sniffed, size-limited) to
Supabase Storage via `src/modules/images/`; reads use signed URLs for
private buckets (payment proofs) and public/signed URLs for catalogue
and staff photos per bucket policy. Rate limits apply on every upload.
`DELETE /services/:id` and `DELETE /staff/:id` (ADMIN/MANAGER) remove a
service/profile with its stored images; both refuse with 409 while
appointments or assignments still reference the row (deactivate/hide it
instead). Reviews carry a display `customerName`: the shop-typed
`reviewerName` for shop-side reviews, else the customer profile name.
The shared pipeline accepts raster images (JPG/PNG kept, WebP/AVIF/GIF/
TIFF re-encoded to JPEG, EXIF stripped, resized and compressed) and
rejects videos, SVG, and HEIC. Service galleries hold at most 10 photos
per service (`GET /services/:id/images` public;
`POST`/`DELETE /services/:id/images[/:photoId]` ADMIN/MANAGER; the
service payloads carry `images` plus the legacy primary `imageUrl`).
