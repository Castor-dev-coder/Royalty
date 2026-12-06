import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, authHeader, clearAccessTokens, generateTemporaryPassword, getAccessToken, logoutRequest, storeAccessTokens, tryRefreshAccessToken } from './api';
import ToastRegion from './components/ToastRegion';
import { showToast } from './lib/toast';
import { codesMatch } from './appointmentCode';
import {
  accountEmailError,
  DURATION_MESSAGE,
  POSITIVE_AMOUNT_MESSAGE,
  TIME_RANGE_MESSAGE,
  EMAIL_MESSAGE,
  isValidAmount,
  isValidDuration,
  isValidEmail,
  isValidPassword,
  isValidPersonName,
  isValidPhilippineMobile,
  isValidTimeRange,
  PASSWORD_MATCH_MESSAGE,
  PASSWORD_MESSAGE,
  personNameMessage,
  PHONE_MESSAGE,
  passwordsMatch,
} from './shared/validation';
import { ThemeProvider } from './theme';
import { ThemeSwitch } from './components/ThemeSwitch';
import { SignOutControl } from './components/SignOutControl';
import { BrandShowcase } from './components/BrandShowcase';
import { SidebarStatusPanel } from './components/SidebarStatusPanel';
import { CalendarSkeleton, ChartSkeleton, FieldError, invalidField, ListSkeleton, Skeleton, SkeletonRegion, StatCardSkeleton, TableSkeleton } from './shared/ui';
import { DataOriginNote, LineChart, type LineAxisPoint, type LineSeries } from './components/charts';
import { AccountsIcon, AttendanceIcon, CalendarIcon, DashboardIcon, PaymentsIcon, StaffIcon } from './components/icons';
import { useDialogBehavior } from './components/useDialogBehavior';
import { clearAccountSession, currentSession, readAccountSession, readLoginSession, storeAccountSession, type AccountRole } from './session';
import { ImageUploadField, type ImageUploadHandle } from './shared/imageUpload';
import { CheckboxMultiSelect, TagMultiSelect, ToggleSwitch } from './shared/profileFields';
import { CustomerAvatar } from './components/CustomerAvatar';
import { ReviewPhotos } from './components/ReviewPhotos';
import { PaymentDetailModal } from './components/PaymentDetailModal';
import { AppointmentCodeInput } from './components/AppointmentCodeInput';
import { RecordPaymentModal, type RecordPaymentOption } from './components/RecordPaymentModal';
import { PaymentSettingsPanel } from './components/PaymentSettingsPanel';
import {
  canEditPaymentSettings,
  canRecordPayment,
  channelBadge,
  channelLabel,
  methodLabel,
  paymentStatusBadge,
  paymentStatusLabel,
  toPaymentRow,
  type PaymentRow,
} from './payments';
import {
  canManageReviewPhotos,
  insertPhoto,
  removePhoto,
  sortPhotos,
  type ReviewPhoto,
} from './reviewPhotos';
import { useAppointmentsQuery, toAppointmentRow, type AppointmentRow } from './appointmentsQuery';
import { currentManilaDateKey, currentManilaMonthKey, manilaDateKey, selectMonthBookings } from './dashboard-month';
import { AttendancePanel } from './attendance/AttendancePanel';
import { StaffCredentialsPanel, issueStaffPassword, type StaffCredentials } from './components/StaffCredentialsPanel';

type Review = {
  id: string;
  customer: string;
  /** The reviewer's name as the API gave it, empty when it is not available.
   *  Photo alt text derives initials from it, with a fallback when empty. */
  reviewerName: string;
  rating: number;
  date: string;
  text: string;
  /** The review's visible photos, ordered; hidden ones never arrive in reads. */
  photos: ReviewPhoto[];
};

type TableRow = {
  id: string;
  accountId?: string;
  user: string;
  email: string;
  role: string;
  status: 'Active' | 'Deactivated' | 'On Vacation';
  lastLogin: string;
  action?: string;
};

type StaffRow = {
  id?: string;
  accountId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  user: string;
  email: string;
  role: string;
  employment: string;
  schedule: string;
  /** Job title shown on the profile and the team page. */
  position?: string;
  /** A short biography shown on the team page. */
  bio?: string;
  /** Roles this staff member may cover. */
  coveredRoles?: string[];
  /** Whether the profile is listed on the team page. */
  showOnTeam?: boolean;
  /** Service categories this staff member performs (category ids). */
  specialties?: string[];
  /** The uploaded staff photo, when one has been stored. */
  photoUrl?: string | null;
  /**
   * Account access: whether the account may sign in.
   * Availability below is a separate concern and never implies access.
   */
  accountStatus: 'Active' | 'Deactivated';
  /** Availability: whether the staff member is working, off, or unavailable. */
  status: 'Active' | 'On Vacation' | 'Day Off';
};

const navSections = [
  {
    label: 'Overview',
    items: [
      { label: 'Business Dashboard', to: '/', Icon: DashboardIcon },
      { label: 'Appointments & Calendar', to: '/appointments', Icon: CalendarIcon },
    ],
  },
  {
    label: 'Management',
    items: [
      { label: 'Account Management', to: '/accounts', Icon: AccountsIcon },
      { label: 'Staff Management', to: '/staff', Icon: StaffIcon },
      { label: 'Attendance', to: '/attendance', Icon: AttendanceIcon },
      { label: 'Payments & Verification', to: '/payments', Icon: PaymentsIcon },
    ],
  },
];

// Staff members work from the same back office as managers and the owner, but
// they only see the operational areas they need. Management, accounts,
// payments and the business dashboard stay out of their navigation.
const staffNavSections = [
  {
    label: 'Operations',
    items: [
      { label: 'Appointments & Calendar', to: '/appointments', Icon: CalendarIcon },
      { label: 'Attendance', to: '/attendance', Icon: AttendanceIcon },
    ],
  },
];

const STAFF_PATHS = new Set(['/appointments', '/attendance']);

/**
 * The roles vocabulary the interface already offers for salon staff: the role
 * labels used across the staff directory and the account roles offered when an
 * account is created. Covered roles are picked from this list, and a role that
 * is not listed can still be added as a custom tag.
 */
const COVERED_ROLE_VOCABULARY = ['Stylist', 'Senior Stylist', 'Nail Tech', 'Manager', 'Staff'];

const weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const APPOINTMENT_STATUS_TEXT: Record<string, string> = {
  RESERVED: 'Reserved',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
};

const SIDEBAR_STATUS_ORDER = ['CONFIRMED', 'RESERVED', 'NO_SHOW', 'COMPLETED', 'CANCELLED'] as const;

const APPOINTMENT_STATUS_BADGE: Record<string, string> = {
  CONFIRMED: 'status-confirmed',
  RESERVED: 'status-reserved',
  NO_SHOW: 'status-noshow',
  COMPLETED: 'status-completed',
  CANCELLED: 'status-cancelled',
};

function appointmentStatusText(status: string): string {
  return APPOINTMENT_STATUS_TEXT[status] ?? String(status).replace('_', ' ').toLowerCase();
}

/**
 * The chart colour for each appointment state.
 *
 * Each token is the solid version of the hue the matching status badge
 * already uses, so a bar and a badge read as the same state wherever they
 * appear. The badge is a soft tint of the colour; the bar is that colour
 * at full strength.
 */
const APPOINTMENT_CHART_COLOR: Record<string, string> = {
  CONFIRMED: 'confirmed',
  RESERVED: 'reserved',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'noshow',
};

/** A calendar date as "Oct 22", for naming a period on a chart. */
/** A request date, shown as a readable calendar date. */
function formatRequestDate(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function shortDate(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  if (!year || !month || !day) return key;
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function appointmentStatusBadge(status: string): string {
  return APPOINTMENT_STATUS_BADGE[status] ?? 'status-noshow';
}

function isPastNonterminal(appointment: { appointmentDate: string; status: string }, todayKey: string): boolean {
  return appointment.appointmentDate < todayKey && (appointment.status === 'CONFIRMED' || appointment.status === 'RESERVED');
}

/** Service completion only after the appointment's end time (server rule). */
function canCompleteService(appointment: AppointmentRow): boolean {
  return `${appointment.appointmentDate}T${appointment.endTime}` <= new Date().toISOString().slice(0, 16);
}

function normalizeWeeklySchedule(days: any[] = []): Array<{ dayOfWeek: number; enabled: boolean; startTime: string; endTime: string }> {
  const normalized = Array.from({ length: 7 }, (_, index) => ({
    dayOfWeek: index + 1,
    enabled: false,
    startTime: '09:00',
    endTime: '17:00',
  }));

  for (const entry of days) {
    const dayOfWeek = Number(entry?.dayOfWeek ?? 0);
    if (dayOfWeek >= 1 && dayOfWeek <= 7) {
      normalized[dayOfWeek - 1] = {
        dayOfWeek,
        enabled: entry?.isActive ?? entry?.enabled ?? true,
        startTime: String(entry?.startTime ?? '09:00'),
        endTime: String(entry?.endTime ?? '17:00'),
      };
    }
  }

  return normalized;
}

function summarizeSchedule(days: Array<{ dayOfWeek: number; enabled: boolean; startTime: string; endTime: string }>) {
  const active = days.filter((day) => day.enabled);
  if (!active.length) return 'No recurring schedule';
  return active.map((day) => `${weekDayLabels[day.dayOfWeek - 1]} ${day.startTime}-${day.endTime}`).join(' · ');
}

// --- staff-schedule saving (per-row API contract) --------------------------

type ScheduleRowLite = { id: string; isActive: boolean; startTime: string; endTime: string };

/**
 * The next occurrence of a weekday (1=Mon..7=Sun) as the effectiveFrom the
 * create API requires: an ISO datetime strictly in the future, computed on the
 * studio's Asia/Manila calendar.
 */
function nextWeekdayIso(dayOfWeek: number): string {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });
  for (let add = 1; add <= 7; add++) {
    const iso = fmt.format(new Date(Date.now() + add * 86_400_000));
    const [y, m, d] = iso.split('-').map(Number);
    const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if ((jsDay === 0 ? 7 : jsDay) === dayOfWeek) return `${iso}T00:00:00.000Z`;
  }
  return `${fmt.format(new Date(Date.now() + 86_400_000))}T00:00:00.000Z`;
}

/** Manager-readable failure text for a schedule save (never raw internals). */
function friendlyScheduleFailure(status: number, serverMessage?: string): string {
  const detail = (serverMessage ?? '').trim();
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return "You don't have permission to make this change.";
  if (status === 404) return 'That schedule entry no longer exists. Reload the page and try again.';
  if (detail && detail.toLowerCase() !== 'validation failed') return detail;
  return "We couldn't save this schedule. Please check the selected staff member and times, then try again.";
}

/** One per-row schedule call against the real API contract (row id + flat body). */
async function callScheduleApi(method: 'POST' | 'PATCH' | 'DELETE', url: string, body: unknown, token: string): Promise<void> {
  let response: Response;
  try {
    response = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeader(token) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("We couldn't save this schedule. Please check your connection, then try again.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(friendlyScheduleFailure(response.status, payload?.error?.message));
  }
}

/**
 * The category ids of a staff member's specialties.
 *
 * The API returns them either as plain ids or as staff-category rows; both
 * shapes name the service category the staff member performs.
 */
function staffSpecialtyIds(staff: any): string[] {
  const rows = Array.isArray(staff?.specialties)
    ? staff.specialties
    : Array.isArray(staff?.staffCategories)
      ? staff.staffCategories
      : [];
  return rows
    .map((entry: any) => String(entry?.categoryId ?? entry?.category?.id ?? entry?.id ?? (typeof entry === 'string' ? entry : '')))
    .filter((id: string) => id.length > 0);
}

function App() {
  return (
    <ThemeProvider>
      <ToastRegion />
      <BrowserRouter>
        <Routes>
          <Route element={<AdminArea />}>
            <Route index element={<BusinessDashboardPage />} />
            <Route path="services" element={<ServiceManagementPage />} />
            <Route path="accounts" element={<AccountManagementPage />} />
            <Route path="staff" element={<StaffManagementPage />} />
            <Route path="attendance" element={<AttendancePanel />} />
            <Route path="appointments" element={<AppointmentPage />} />
            <Route path="payments" element={<PaymentPage />} />
            {/* An unknown or bookmarked URL returns to the dashboard rather
                than rendering an empty document. */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

/**
 * The administrator area.
 *
 * Managers, the owner and staff all work from this shell. The navigation and
 * the route guard below decide which areas a session sees; the API enforces
 * the same boundary, so hiding a page here is a convenience and not the
 * control.
 */
function AdminArea() {
  return <Shell />;
}

function useReviewData() {
  const [data, setData] = useState<Review[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const token = getAccessToken();

    apiFetch(`${baseUrl}/reviews?page=1&limit=3`, {
      signal: controller.signal,
      headers: authHeader(token),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unavailable');
        return res.json();
      })
      .then((payload) => {
        const records = payload?.data?.reviews ?? [];
        if (Array.isArray(records) && records.length > 0) {
          const mapped = records.map((item: any) => ({
            id: String(item.id ?? item.appointment?.id ?? ''),
            customer: item.customer ?? item.customerName ?? 'Verified Customer',
            // The display name above falls back to a label; alt text must fall
            // back differently, so the raw name (when any) is kept alongside.
            reviewerName: String(item.customer ?? item.customerName ?? ''),
            rating: Number(item.rating ?? 5),
            date: item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent',
            text: item.comment || 'Customer review',
            // Reads only ever carry visible photos, in review order.
            photos: sortPhotos(
              (Array.isArray(item.photos) ? item.photos : [])
                .filter((photo: any) => photo && photo.url && !photo.hidden)
                .map((photo: any, index: number) => ({
                  id: String(photo.id ?? `${item.id}-${index}`),
                  position: Number(photo.position ?? index),
                  url: String(photo.url),
                  hidden: false,
                })),
            ),
          }));
          setData(mapped);
        }
      })
      .catch(() => setData([]));

    return () => controller.abort();
  }, []);

  /**
   * Hide or unhide one review photo through the audited moderation endpoint.
   *
   * The response confirms the photo's new state; that state drives the list.
   * A hidden photo is removed locally (the API filters it out of reads), and
   * unhiding puts it back at its position.
   */
  const togglePhotoHidden = useCallback(
    async (reviewId: string, photo: ReviewPhoto, hidden: boolean): Promise<boolean> => {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const token = getAccessToken();
      try {
        const res = await apiFetch(`${baseUrl}/reviews/${reviewId}/photos/${photo.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeader(token) },
          body: JSON.stringify({ hidden }),
        });
        if (!res.ok) return false;
        const payload = await res.json().catch(() => null);
        const confirmed = payload?.data?.photo;
        const confirmedHidden =
          confirmed && typeof confirmed.hidden === 'boolean' ? confirmed.hidden : hidden;
        setData((previous) =>
          previous.map((review) =>
            review.id !== reviewId
              ? review
              : {
                  ...review,
                  photos: confirmedHidden
                    ? removePhoto(review.photos, photo.id)
                    : insertPhoto(review.photos, { ...photo, hidden: false }),
                },
          ),
        );
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  return { reviews: data, togglePhotoHidden };
}

type LoadState = 'loading' | 'ready' | 'error';

function useAccountData() {
  const [data, setData] = useState<TableRow[]>([]);
  const [status, setStatus] = useState<LoadState>('loading');

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setStatus('error');
      return;
    }

    const controller = new AbortController();
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

    apiFetch(`${baseUrl}/accounts?page=1&limit=100`, {
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unavailable');
        return res.json();
      })
      .then((payload) => {
        const records = payload?.data?.accounts ?? payload?.data ?? [];
        if (Array.isArray(records)) {
          const mapped: TableRow[] = records.map((account: any) => ({
            id: String(account.email ?? 'AC').slice(0, 2).toUpperCase(),
            accountId: String(account.id ?? ''),
            user: `${account.firstName ?? ''} ${account.lastName ?? ''}`.trim() || String(account.email ?? 'Account').split('@')[0],
            email: account.email ?? 'unknown@example.com',
            role: ({ ADMIN: 'Super Admin', MANAGER: 'Manager', STAFF: 'Staff', CUSTOMER: 'Customer' } as Record<string, string>)[account.role] ?? account.role ?? 'Staff',
            status: (account.status === 'DEACTIVATED' ? 'Deactivated' : 'Active') as TableRow['status'],
            lastLogin: account.createdAt ? new Date(account.createdAt).toLocaleDateString() : 'Not tracked',
          }));
          setData(mapped);
        }
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setData([]);
          setStatus('error');
        }
      });

    return () => controller.abort();
  }, []);

  return [data, setData, status] as const;
}

function useStaffData() {
  const [data, setData] = useState<StaffRow[]>([]);
  const [status, setStatus] = useState<LoadState>('loading');

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setStatus('error');
      return;
    }
    const controller = new AbortController();
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      apiFetch(`${baseUrl}/staff?page=1&limit=100`, { signal: controller.signal, headers }),
      apiFetch(`${baseUrl}/accounts?page=1&limit=100`, { signal: controller.signal, headers }),
      apiFetch(`${baseUrl}/schedules/staff`, { signal: controller.signal, headers }),
    ])
      .then(async ([staffResponse, accountResponse, scheduleResponse]) => {
        if (!staffResponse.ok) throw new Error('Unable to load staff directory.');
        const staffPayload = await staffResponse.json();
        const accountPayload = accountResponse.ok ? await accountResponse.json() : { data: { accounts: [] } };
        const schedulePayload = scheduleResponse.ok ? await scheduleResponse.json() : { data: { staffSchedules: [] } };
        const emails = new Map((accountPayload?.data?.accounts ?? []).map((account: any) => [account.id, account.email]));
        // The account status is read from the account row, separately from the
        // staff work status. A deactivated account blocks sign-in; a day off
        // does not.
        const accountStatuses = new Map((accountPayload?.data?.accounts ?? []).map((account: any) => [account.id, account.status]));
        const schedules = new Map<string, any[]>();
        for (const schedule of schedulePayload?.data?.staffSchedules ?? []) {
          const current = schedules.get(schedule.staffId) ?? [];
          schedules.set(schedule.staffId, [...current, schedule]);
        }
        const records = staffPayload?.data?.staff ?? [];
        setData(records.map((staff: any) => ({
          id: String(staff.id),
          accountId: String(staff.accountId),
          firstName: String(staff.firstName ?? ''),
          lastName: String(staff.lastName ?? ''),
          phone: String(staff.phone ?? ''),
          user: `${staff.firstName} ${staff.lastName}`.trim(),
          email: emails.get(staff.accountId) ?? 'Email not available',
          role: staff.primaryRole,
          employment: staff.employmentType === 'PART_TIME' ? 'Part Time' : 'Full Time',
          position: String(staff.position ?? ''),
          bio: String(staff.bio ?? ''),
          coveredRoles: Array.isArray(staff.coveredRoles) ? staff.coveredRoles.map((role: unknown) => String(role)) : [],
          showOnTeam: Boolean(staff.showOnTeam),
          specialties: staffSpecialtyIds(staff),
          photoUrl: (staff.photoUrl ?? staff.photo ?? null) as string | null,
          schedule: (schedules.get(staff.id) ?? []).filter((schedule) => schedule.isActive).sort((left, right) => left.dayOfWeek - right.dayOfWeek).map((schedule) => {
            const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][schedule.dayOfWeek - 1] ?? '';
            const formatTime = (time: string) => {
              const [hour, minute] = time.split(':').map(Number);
              return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''}${hour >= 12 ? 'PM' : 'AM'}`;
            };
            // A non-breaking hyphen keeps a time range together when the schedule
            // wraps onto a second line, instead of splitting "9AM-" from "6PM".
            return `${day || (schedule.dayOfWeek === 0 ? 'Sun' : '')}, ${formatTime(schedule.startTime)}\u2011${formatTime(schedule.endTime)}`;
          }).join(' · ') || 'No schedule assigned',
          accountStatus: (accountStatuses.get(staff.accountId) === 'DEACTIVATED' ? 'Deactivated' : 'Active') as StaffRow['accountStatus'],
          status: staff.workStatus === 'ON_DUTY' ? 'Active' : staff.workStatus === 'UNAVAILABLE' ? 'On Vacation' : 'Day Off',
        })));
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setData([]);
          setStatus('error');
        }
      });

    return () => controller.abort();
  }, []);

  return [data, setData, status] as const;
}

/** A readable account label from the signed-in email ("studio.owner" -> "Studio Owner"). */
function accountLabel(email?: string): string {
  if (!email) return 'Signed in';
  return email
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(getAccessToken()));  // A stored session (non-secret metadata) is the hint to silently restore the
  // httpOnly-cookie session before showing the sign-in page — a valid session
  // must never flash the login screen on reload.
  const [restoring, setRestoring] = useState(() => Boolean(readAccountSession()));
  const [sessionExpired, setSessionExpired] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavToggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!restoring) return;
    let cancelled = false;
    void (async () => {
      const restored = await tryRefreshAccessToken();
      if (cancelled) return;
      if (restored) {
        setIsAuthenticated(true);
      } else {
        // Invalid/expired cookie: drop the stored session and say so on the
        // sign-in page instead of failing silently.
        clearAccessTokens();
        clearAccountSession();
        setSessionExpired(true);
      }
      setRestoring(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [restoring]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        mobileNavToggleRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const pageTitle = useMemo(() => {
    if (location.pathname === '/accounts') return 'Authentication & Account Management';
    if (location.pathname === '/staff') return 'Staff Directory & Performance';
    if (/^\/staff\/[^/]+\/edit$/.test(location.pathname)) return 'Edit Staff Account';
    if (location.pathname === '/attendance') return 'Staff Attendance';
    if (location.pathname === '/appointments') return 'Appointment Management';
    if (location.pathname === '/payments') return 'Payments & Verification';
    if (location.pathname === '/services') return 'Service Management';
    return 'Business Dashboard';
  }, [location.pathname]);

  const session = currentSession(getAccessToken());
  const role = session?.role ?? null;
  const isStaff = role === 'STAFF';
  const sections = isStaff ? staffNavSections : navSections;

  // A staff session only works from the operational pages. Typing a manager
  // URL lands on appointments instead of rendering a page the session cannot
  // use; the API still authorizes every request.
  useEffect(() => {
    if (!isAuthenticated || !isStaff) return;
    if (!STAFF_PATHS.has(location.pathname)) navigate('/appointments', { replace: true });
  }, [isAuthenticated, isStaff, location.pathname, navigate]);

  if (restoring) {
    return (
      <div className="login-page" role="status" aria-live="polite">
        <main className="login-form-panel">
          <div className="login-pane">
            <p className="login-lede">Restoring your session…</p>
          </div>
        </main>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage sessionExpired={sessionExpired} onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="page-bg">
      <div className="viewer-shell">
        <button
          ref={mobileNavToggleRef}
          type="button"
          className="mobile-nav-toggle"
          aria-label="Toggle navigation"
          aria-expanded={mobileNavOpen}
          aria-controls="primary-navigation"
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <aside className={`sidebar${mobileNavOpen ? ' mobile-open' : ''}`}>
          <div className="brand-wrap sidebar-brand">
            <div className="brand-mark" aria-hidden="true"><img src="/images/Logo.jpg" alt="" /></div>
            <div>
              <h1>ROYALTY SALON</h1>
              <p>Back Office</p>
            </div>
          </div>
          {/* Brand, navigation and status share the column; only this middle
              region scrolls when it outgrows the viewport, so the sign-out
              control below is always on screen and never overlapped. */}
          <div className="sidebar-scroll">
            <nav className="nav" id="primary-navigation" aria-label="Main navigation">
              {sections.map((section) => (
                <div key={section.label}>
                  <p className="nav-section">{section.label}</p>
                  {section.items.map(({ label, to, Icon }) => (
                    <NavLink key={label} to={to} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} onClick={() => setMobileNavOpen(false)}>
                      <span className="nav-icon" aria-hidden="true"><Icon /></span>
                      {label}
                    </NavLink>
                  ))}
                </div>
              ))}
            </nav>
            <SidebarStatusPanel showPayments={!isStaff} />
          </div>
          <SignOutControl
            label={accountLabel(session?.email)}
            initials={(session?.email ?? 'SA').slice(0, 2).toUpperCase()}
            onSignOut={() => {
              // Server-side revocation first (clears the httpOnly refresh
              // cookie), then the local session state.
              void logoutRequest().finally(() => {
                clearAccessTokens();
                clearAccountSession();
                setIsAuthenticated(false);
                window.location.reload();
              });
            }}
          />
        </aside>

        <main className="content-panel">
          <section className="page-header">
            <div>
              <p className="page-eyebrow">Royalty Salon</p>
              <h2>{pageTitle}</h2>
              <p>
                {location.pathname === '/accounts'
                  ? 'Manage role-based access, create staff accounts, and view audit activity.'
                  : location.pathname === '/staff'
                    ? 'View all professional staff, metrics, and current schedules.'
                    : location.pathname === '/attendance'
                      ? 'Record time in and time out, and correct attendance records.'
                      : location.pathname === '/appointments'
                      ? 'Track appointments, slot availability, and customer confirmations.'
                      : location.pathname === '/payments'
                        ? 'Review transaction activity, verify payments, and manage submissions.'
                        : location.pathname === '/services'
                          ? 'Manage service categories, pricing, and availability.'
                        : 'Overview of bookings, revenue, and customer insights.'}
              </p>
            </div>
            <div className="page-header-actions">
              <ThemeSwitch />
            </div>
          </section>


          {(location.pathname === '/' || location.pathname === '/services') && !isStaff && (
            <nav className="dashboard-tabs" aria-label="Dashboard sections">
              <NavLink to="/" end className={({ isActive }) => `dashboard-tab${isActive ? ' active' : ''}`}>Overview</NavLink>
              <NavLink to="/services" className={({ isActive }) => `dashboard-tab${isActive ? ' active' : ''}`}>Service Management</NavLink>
            </nav>
          )}

          <div className="route-content">
            <Outlet />
          </div>
        </main>
      </div>

    </div>
  );
}

function BusinessDashboardPage() {
  const { reviews: reviewData, togglePhotoHidden } = useReviewData();
  // Photo moderation is offered to the roles the API allows it for; the
  // endpoint re-checks whatever the interface chose to show.
  const canManagePhotos = canManageReviewPhotos(currentSession(getAccessToken())?.role ?? null);
  const [photoNotice, setPhotoNotice] = useState<
    { message: string; reviewId?: string; photo?: ReviewPhoto } | null
  >(null);

  // The reviews column is height-matched to the services panel beside it and
  // scrolls its own list, instead of stretching the row and leaving a dead
  // zone under the service rows. Below the two-column breakpoint the match
  // is cleared so the stacked panel keeps its natural height.
  const servicePanelRef = useRef<HTMLElement | null>(null);
  const reviewPanelRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const servicePanel = servicePanelRef.current;
    const reviewPanel = reviewPanelRef.current;
    if (!servicePanel || !reviewPanel) return undefined;
    const matchHeight = () => {
      if (window.matchMedia('(max-width: 620px)').matches) {
        reviewPanel.style.height = '';
      } else {
        reviewPanel.style.height = `${servicePanel.offsetHeight}px`;
      }
    };
    matchHeight();
    const observer = new ResizeObserver(matchHeight);
    observer.observe(servicePanel);
    window.addEventListener('resize', matchHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', matchHeight);
    };
  }, []);

  /**
   * Hide or unhide one review photo and report the API-confirmed outcome.
   * A hidden photo leaves the review's list, so the notice offers the way
   * back (unhide) until the next load.
   */
  async function handleTogglePhotoHidden(reviewId: string, photo: ReviewPhoto, hidden: boolean) {
    const confirmed = await togglePhotoHidden(reviewId, photo, hidden);
    if (confirmed) {
      setPhotoNotice(
        hidden
          ? { message: 'Photo hidden — it no longer appears in this review.', reviewId, photo }
          : { message: 'Photo visible again.' },
      );
    } else {
      setPhotoNotice({ message: 'The photo could not be updated. Please try again.' });
    }
    return confirmed;
  }
  // One live query feeds the whole page: the summary cards and the month
  // panel below both render from the same selector over these bookings.
  const { appointments, loading } = useAppointmentsQuery();
  const monthKey = currentManilaMonthKey();
  const todayKey = currentManilaDateKey();
  const monthLabel = new Date(`${monthKey}-01T12:00:00`).toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  // The one selector both views read from: the month's bookings, their
  // count, and the sum of their prices. The summary cards and the month
  // panel can never disagree because they read the same output.
  const monthSelection = selectMonthBookings(appointments, monthKey);
  const monthAppointments = monthSelection.bookings;
  const monthCount = monthSelection.count;
  const monthRevenue = monthSelection.totalAmount;
  const completedRevenue = monthAppointments
    .filter((item) => item.status === 'COMPLETED')
    .reduce((sum, item) => sum + Number(item.totalAmount ?? 0), 0);
  const outstandingRevenue = monthAppointments
    .filter((item) => item.status === 'RESERVED' || item.status === 'CONFIRMED')
    .reduce((sum, item) => sum + Number(item.totalAmount ?? 0), 0);
  const averageRating = reviewData.length ? (reviewData.reduce((total, review) => total + review.rating, 0) / reviewData.length).toFixed(1) : '—';
  const dashboardMetrics = [
    // A cancelled appointment is not a booking, so it is left out of the
    // count. This keeps the figure in step with today's schedule in the
    // sidebar, which lists the bookings that are still going ahead.
    { label: "TODAY'S BOOKINGS", value: appointments.filter((item) => item.appointmentDate === todayKey && item.status !== 'CANCELLED').length, suffix: 'EXCL. CANCELLED' },
    { label: 'TOTAL APPOINTMENTS', value: monthCount, suffix: monthLabel },
    { label: 'COMPLETED', value: monthAppointments.filter((item) => item.status === 'COMPLETED').length, suffix: monthLabel },
    { label: 'CANCELLED', value: monthAppointments.filter((item) => item.status === 'CANCELLED').length, suffix: monthLabel },
    // Revenue is the booked value of the month: the price of every booking
    // in it, summed by the same selector that counts the bookings.
    { label: 'REVENUE', value: `₱${monthRevenue.toLocaleString()}`, suffix: monthLabel },
    { label: 'AVG RATINGS', value: averageRating, suffix: 'RECENT REVIEWS' },
  ];
  // One point per day, read from the appointment records. The axis carries
  // the calendar date so the tooltip can name the day it belongs to. The
  // days are taken in Asia/Manila, the studio's operating timezone.
  const bookingAxis: LineAxisPoint[] = Array.from({ length: 7 }, (_, index) => {
    const key = manilaDateKey(new Date(Date.now() - (6 - index) * 86400000)) ?? '';
    const date = new Date(`${key}T12:00:00`);
    return {
      key,
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      fullLabel: date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
    };
  });
  const bookingSeries: LineSeries[] = [{
    key: 'appointments',
    label: 'Appointments',
    color: '--chart-fill',
    values: Object.fromEntries(bookingAxis.map((point) => [
      point.key,
      appointments.filter((item) => item.appointmentDate === point.key).length,
    ])),
  }];
  const topServices = new Map<string, number>();
  for (const appointment of monthAppointments) {
    for (const service of appointment.services ?? []) {
      topServices.set(service.serviceName, (topServices.get(service.serviceName) ?? 0) + 1);
    }
  }
  const serviceScores = [...topServices.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);
  const maxServiceCount = Math.max(1, ...serviceScores.map((service) => service.count));

  return (
    <>
      <div className="stats-grid six-col">
        {loading
          ? Array.from({ length: 6 }, (_, index) => <StatCardSkeleton key={index} />)
          : dashboardMetrics.map((metric) => (
            <div key={metric.label} className="stat-card">
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
              <small>{metric.suffix}</small>
            </div>
          ))}
      </div>

      <div className="two-col-panel">
        <section className="panel chart-panel">
          <div className="panel-header compact">
            <h3>Appointments by day</h3>
            <span>Last 7 days</span>
          </div>
          {loading ? (
            <SkeletonRegion label="Loading appointments by day">
              <ChartSkeleton height={292} />
            </SkeletonRegion>
          ) : (
            <>
              <p className="chart-caption">
                <span>{shortDate(bookingAxis[0].key)} – {shortDate(bookingAxis[bookingAxis.length - 1].key)}</span>
                <span>{Object.values(bookingSeries[0].values).reduce((sum, value) => sum + value, 0)} appointments</span>
              </p>
              <LineChart
                axis={bookingAxis}
                series={bookingSeries}
                unit="appointments"
                metricName="Appointments"
                emptyMessage="No appointments were recorded in the last seven days."
                height={292}
              />
              <DataOriginNote>Read from the appointment records on this page.</DataOriginNote>
            </>
          )}
        </section>

        <section className="panel summary-panel">
          <div className="panel-header compact">
            <h3>Payment Summary</h3>
            <span>Month</span>
          </div>
          {loading && (
            <SkeletonRegion label="Loading the payment summary">
              <ListSkeleton rows={4} />
            </SkeletonRegion>
          )}
          {!loading && <ul className="summary-list">
            {/* Every figure here is one row of the same month selection the
                summary cards render from — one selector, no second query. */}
            <li><span>Bookings</span><strong>{monthCount}</strong></li>
            <li><span>This Month</span><strong>₱{monthRevenue.toLocaleString()}</strong></li>
            <li><span>Completed value</span><strong>₱{completedRevenue.toLocaleString()}</strong></li>
            <li><span>Outstanding value</span><strong>₱{outstandingRevenue.toLocaleString()}</strong></li>
          </ul>}
          {!loading && (
            <DataOriginNote>Booking prices read from the appointment records on this page.</DataOriginNote>
          )}
        </section>
      </div>

      <div className="two-col-panel lower-panel">
        <section className="panel service-panel" ref={servicePanelRef}>
          <div className="panel-header compact">
            <h3>Most Frequently Booked Services</h3>
            <span>This month</span>
          </div>
          <div className="service-list">
            {serviceScores.map((service) => (
              <div key={service.name} className="service-row">
                <div className="service-name">{service.name}</div>
                <div className="service-meter"><span style={{ width: `${(service.count / maxServiceCount) * 100}%` }} /></div>
                <div className="service-score">{service.count}</div>
              </div>
            ))}
            {serviceScores.length === 0 && <p className="empty-list">No service bookings to show for this period.</p>}
          </div>
        </section>

        <section className="panel review-panel" ref={reviewPanelRef}>
          <div className="panel-header compact">
            <h3>Reviews &amp; Ratings</h3>
            <span className="rating-pill">{averageRating}</span>
          </div>
          <div className="customer-rating-row">
            <strong>{averageRating}</strong>
            <small>Based on {reviewData.length} recent reviews</small>
          </div>
          <div className="review-list" role="region" aria-label="Recent reviews" tabIndex={0}>
            {reviewData.map((review) => (
              <div key={review.id} className="review-item">
                <div className="review-head">
                  <span className="person-inline"><CustomerAvatar name={review.customer} /><strong>{review.customer}</strong></span>
                  <span>{review.date}</span>
                </div>
                <div className="stars" aria-label={`Rated ${review.rating} stars`}>
                  {'★★★★★'.slice(0, review.rating)}
                </div>
                <p>{review.text}</p>
                <ReviewPhotos
                  reviewId={review.id}
                  reviewerName={review.reviewerName}
                  photos={review.photos}
                  canManage={canManagePhotos}
                  onTogglePhotoHidden={handleTogglePhotoHidden}
                />
              </div>
            ))}
            {reviewData.length === 0 && <p className="empty-list">No reviews to show yet.</p>}
            {reviewData.length > 0 && reviewData.every((review) => review.photos.length === 0) && (
              <p className="empty-list">No review photos yet.</p>
            )}
          </div>
          {photoNotice && (
            <p className="review-photo-notice" role="status">
              {photoNotice.message}{' '}
              {photoNotice.reviewId && photoNotice.photo && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() =>
                    handleTogglePhotoHidden(photoNotice.reviewId!, photoNotice.photo!, false)
                  }
                >
                  Unhide
                </button>
              )}
            </p>
          )}
        </section>
      </div>

    </>
  );
}

type ServiceRecord = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  isActive: boolean;
  imageUrl?: string | null;
};

type CategoryRecord = { id: string; name: string; isActive: boolean };

function ServiceManagementPage() {
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deactivated'>('all');
  const [editing, setEditing] = useState<ServiceRecord | null | 'new'>(null);
  const [action, setAction] = useState<{ type: 'delete' | 'suspend'; service: ServiceRecord } | null>(null);
  const [manageCategories, setManageCategories] = useState(false);
  const [outcome, setOutcome] = useState<{ success: boolean; title: string; message: string } | null>(null);
  const token = getAccessToken();

  async function loadCatalog(signal?: AbortSignal) {
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    const [serviceResponse, categoryResponse] = await Promise.all([
      apiFetch(`${baseUrl}/services`, { signal, headers }),
      apiFetch(`${baseUrl}/services/categories`, { signal, headers }),
    ]);
    const [servicePayload, categoryPayload] = await Promise.all([serviceResponse.json(), categoryResponse.json()]);
    if (!serviceResponse.ok) throw new Error(servicePayload.message ?? 'Unable to load services.');
    if (!categoryResponse.ok) throw new Error(categoryPayload.message ?? 'Unable to load service categories.');
    setServices(servicePayload?.data?.services ?? []);
    setCategories(categoryPayload?.data?.categories ?? []);
  }

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setLoadError('Sign in to view the service catalog.');
      return;
    }
    const controller = new AbortController();
    loadCatalog(controller.signal)
      .catch((cause) => { if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : 'Unable to load the service catalog.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const visibleServices = services.filter((service) =>
    (categoryFilter === 'all' || service.categoryId === categoryFilter)
    && (statusFilter === 'all' || (statusFilter === 'active' ? service.isActive : !service.isActive))
    && `${service.name} ${service.categoryName} ${service.description ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );

  async function saveService(values: { categoryId: string; name: string; description: string; price: number; durationMinutes: number }, service: ServiceRecord | null): Promise<string | null> {
    if (!token) throw new Error('Sign in with an administrator account to manage services.');
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const response = await apiFetch(service ? `${baseUrl}/services/${service.id}` : `${baseUrl}/services`, {
      method: service ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader(token) },
      body: JSON.stringify(values),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message ?? 'Unable to save the service.');
    await loadCatalog();
    // The image is uploaded against the saved service, so the caller needs
    // its id before the editor closes.
    return String(payload?.data?.service?.id ?? payload?.data?.id ?? service?.id ?? '') || null;
  }

  /** Close the editor and report the outcome once the image upload has settled. */
  function handleServiceSaved(summary: { name: string; isEdit: boolean }) {
    setEditing(null);
    setOutcome({ success: true, title: summary.isEdit ? 'Service updated' : 'Service added', message: `${summary.name} has been saved to the service catalog.` });
  }

  async function updateServiceStatus(service: ServiceRecord, active: boolean, deleting = false) {
    if (!token) { setOutcome({ success: false, title: 'Sign in required', message: 'Sign in with an administrator account to manage services.' }); return; }
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const response = await apiFetch(`${baseUrl}/services/${service.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ isActive: active }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message ?? 'Unable to update the service.');
    await loadCatalog();
    setAction(null);
    setOutcome({ success: true, title: deleting ? 'Service archived' : active ? 'Service activated' : 'Service suspended', message: `${service.name} is now ${active ? 'available' : 'inactive'} in the catalog.` });
  }

  return (
    <section className="panel service-management">
      <div className="panel-header service-management-header">
        <div><h3>Service Catalog</h3><p>Maintain the services, categories, and rates shown throughout the studio.</p></div>
        <div className="service-toolbar">
          <button type="button" className="secondary-action" onClick={() => setManageCategories(true)}>Manage Categories</button>
          <button type="button" className="primary-button" disabled={!token} onClick={() => setEditing('new')}>+ Add Service</button>
        </div>
      </div>
      <div className="service-filters">
        <input aria-label="Search services" type="search" className="search-input" placeholder="Search by service name or category" value={search} onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="Filter by category" className="modal-input" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="all">All categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <select aria-label="Filter by status" className="modal-input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | 'active' | 'deactivated')}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="deactivated">Deactivated</option>
        </select>
      </div>
      {loading && (
        <SkeletonRegion label="Loading the service catalogue">
          <TableSkeleton rows={5} columns={4} />
        </SkeletonRegion>
      )}
      {loadError && <p className="form-error" role="alert">{loadError}</p>}
      {!loading && !loadError && (
        <div className="service-table-scroll">
          <table role="table" className="responsive-table">
            <thead role="rowgroup"><tr><th role="columnheader" scope="col">Service</th><th role="columnheader" scope="col">Category</th><th role="columnheader" scope="col">Duration</th><th role="columnheader" scope="col">Price</th><th role="columnheader" scope="col">Status</th><th role="columnheader" scope="col">Actions</th></tr></thead>
            <tbody role="rowgroup">
              {visibleServices.map((service) => (
                <tr role="row" key={service.id}>
                  <td role="cell" data-label="Service" data-primary><strong>{service.name}</strong>{service.description && <small className="service-description">{service.description}</small>}</td>
                  <td role="cell" data-label="Category">{service.categoryName}</td>
                  <td role="cell" data-label="Duration">{service.durationMinutes} min</td>
                  <td role="cell" data-label="Price">₱{Number(service.price).toLocaleString()}</td>
                  <td role="cell" data-label="Status"><span className={`status-badge ${service.isActive ? 'success' : 'warning'}`}>{service.isActive ? 'Active' : 'Deactivated'}</span></td>
                  <td className="cell-actions" role="cell" data-label="Actions"><div className="service-actions">
                    <button type="button" className="link-button" onClick={() => setEditing(service)}>Edit</button>
                    <button type="button" className={`link-button${service.isActive ? ' danger-link' : ' approve-link'}`} onClick={() => setAction({ type: 'suspend', service })}>{service.isActive ? 'Suspend' : 'Activate'}</button>
                    <button type="button" className="link-button danger-link" disabled={!service.isActive} onClick={() => setAction({ type: 'delete', service })}>Archive</button>
                  </div></td>
                </tr>
              ))}
              {visibleServices.length === 0 && <tr role="row"><td colSpan={6} className="cell-empty" role="cell" data-empty>{services.length ? 'No services match these filters.' : 'No services in the catalog yet.'}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {editing !== null && <ServiceEditorModal service={editing === 'new' ? null : editing} categories={categories.filter((category) => category.isActive)} onClose={() => setEditing(null)} onSave={saveService} onSaved={handleServiceSaved} />}
      {manageCategories && <CategoryManagerModal categories={categories} onClose={() => setManageCategories(false)} onChanged={async () => { await loadCatalog(); }} onOutcome={setOutcome} />}
      {action && (
        <ConfirmModal
          title={action.type === 'delete' ? 'Archive Service?' : action.service.isActive ? 'Suspend Service?' : 'Activate Service?'}
          message={action.type === 'delete'
            ? `${action.service.name} will be archived from the active catalog. Past appointment records are preserved.`
            : `${action.service.name} will be ${action.service.isActive ? 'unavailable' : 'available'} for new bookings.`}
          confirmLabel={action.type === 'delete' ? 'Archive service' : action.service.isActive ? 'Suspend service' : 'Activate service'}
          danger={action.type === 'delete' || action.service.isActive}
          onClose={() => setAction(null)}
          onConfirm={async () => { await updateServiceStatus(action.service, action.type !== 'delete' && !action.service.isActive, action.type === 'delete'); }}
          onError={(error) => setOutcome({ success: false, title: 'Unable to update service', message: error })}
        />
      )}
      {outcome && <ResultModal {...outcome} onClose={() => setOutcome(null)} />}
    </section>
  );
}

function ServiceEditorModal({ service, categories, onClose, onSave, onSaved }: {
  service: ServiceRecord | null;
  categories: CategoryRecord[];
  onClose: () => void;
  onSave: (values: { categoryId: string; name: string; description: string; price: number; durationMinutes: number }, service: ServiceRecord | null) => Promise<string | null>;
  onSaved: (summary: { name: string; isEdit: boolean }) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const imageRef = useRef<ImageUploadHandle | null>(null);
  const dialogRef = useDialogBehavior<HTMLFormElement>(onClose);

  /**
   * Check the fields of the service editor.
   *
   * The price is a peso amount, so it may hold two decimal places and may
   * not be negative. The duration is a count of whole minutes. The name is
   * the name of a service, not the name of a person, so the personal-name
   * rule does not apply to it.
   */
  function collectFieldErrors(form: FormData): Record<string, string> {
    const errors: Record<string, string> = {};
    const name = String(form.get('name') ?? '').trim();
    const description = String(form.get('description') ?? '').trim();
    const price = String(form.get('price') ?? '').trim();
    const duration = String(form.get('durationMinutes') ?? '').trim();
    if (!name) errors.name = 'Enter a name for the service.';
    else if (name.length > 200) errors.name = 'Keep the name under 200 characters.';
    if (description.length > 500) errors.description = 'Keep the description under 500 characters.';
    if (!price) errors.price = 'Enter a price.';
    // The API requires a price above zero, so the field does too.
    else if (!isValidAmount(price, { allowZero: false })) errors.price = POSITIVE_AMOUNT_MESSAGE;
    if (!duration) errors.durationMinutes = 'Enter a duration.';
    else if (!isValidDuration(duration)) errors.durationMinutes = DURATION_MESSAGE;
    return errors;
  }

  function recheckField(field: string, form: HTMLFormElement | null) {
    if (!form) return;
    if (!Object.prototype.hasOwnProperty.call(fieldErrors, field)) return;
    const errors = collectFieldErrors(new FormData(form));
    setFieldErrors((current) => {
      const next = { ...current };
      if (errors[field]) next[field] = errors[field];
      else delete next[field];
      return next;
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const errors = collectFieldErrors(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      // The dialog stays open and keeps what was typed.
      for (const field of ['name', 'description', 'price', 'durationMinutes']) {
        if (!errors[field]) continue;
        event.currentTarget.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
        break;
      }
      return;
    }
    setBusy(true);
    setError('');
    const name = String(form.get('name')).trim();
    try {
      const savedId = await onSave({
        categoryId: String(form.get('categoryId')),
        name,
        description: String(form.get('description')).trim(),
        price: Number(form.get('price')),
        durationMinutes: Number(form.get('durationMinutes')),
      }, service);

      // The image is stored against the saved service, so it is uploaded
      // after the service exists.
      if (imageRef.current?.hasPendingFile()) {
        if (!savedId) {
          throw new Error('The service was saved, but its image could not be uploaded because the service id was not returned.');
        }
        await imageRef.current.upload(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/services/${savedId}/image`);
      }
      onSaved({ name, isEdit: Boolean(service) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save the service.');
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="service-editor-title" onClick={onClose}>
      <form ref={dialogRef} className="modal-card service-modal" onSubmit={submit} onClick={(event) => event.stopPropagation()} noValidate>
        <div className="modal-header"><h3 id="service-editor-title">{service ? 'Edit Service' : 'Add Service'}</h3><button type="button" className="close-button" aria-label="Close" onClick={onClose}>×</button></div>

        <ImageUploadField ref={imageRef} label="SERVICE PHOTO" idPrefix="service-image" initialUrl={service?.imageUrl ?? null} />

        <label className="field-label">SERVICE NAME
          <input className="modal-input" name="name" defaultValue={service?.name ?? ''} required maxLength={200}
            onBlur={(event) => recheckField('name', event.currentTarget.form)}
            {...invalidField('service-name-error', fieldErrors.name)} />
          <FieldError id="service-name-error" message={fieldErrors.name} />
        </label>
        <label className="field-label">CATEGORY<select className="modal-input" name="categoryId" defaultValue={service?.categoryId ?? categories[0]?.id ?? ''} required>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="field-label">DESCRIPTION
          <textarea className="modal-input" name="description" defaultValue={service?.description ?? ''} maxLength={500} rows={3}
            onBlur={(event) => recheckField('description', event.currentTarget.form)}
            {...invalidField('service-description-error', fieldErrors.description)} />
          <FieldError id="service-description-error" message={fieldErrors.description} />
        </label>
        <div className="form-grid">
          <label className="field-label">PRICE (PHP)
          <input className="modal-input" name="price" type="text" inputMode="decimal" min="0" step="0.01"
            defaultValue={service?.price ?? ''} required
            onBlur={(event) => recheckField('price', event.currentTarget.form)}
            {...invalidField('service-price-error', fieldErrors.price)} />
          <FieldError id="service-price-error" message={fieldErrors.price} />
        </label>
          <label className="field-label">DURATION (MINUTES)
          <input className="modal-input" name="durationMinutes" type="text" inputMode="numeric" min="1" max="300" step="1"
            defaultValue={service?.durationMinutes ?? ''} required
            onBlur={(event) => recheckField('durationMinutes', event.currentTarget.form)}
            {...invalidField('service-duration-error', fieldErrors.durationMinutes)} />
          <FieldError id="service-duration-error" message={fieldErrors.durationMinutes} />
        </label>
        </div>
        {categories.length === 0 && <p className="form-error">Add an active category before creating a service.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary-action" onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy || categories.length === 0}>{busy ? 'Saving…' : 'Save Service'}</button></div>
      </form>
    </div>
  );
}

function CategoryManagerModal({ categories, onClose, onChanged, onOutcome }: {
  categories: CategoryRecord[];
  onClose: () => void;
  onChanged: () => Promise<void>;
  onOutcome: (result: { success: boolean; title: string; message: string }) => void;
}) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogBehavior(onClose);
  async function saveCategory(id?: string) {
    const name = (id ? editingName : newName).trim();
    // A category is a short label, so it is checked as short text rather
    // than by any of the rules meant for a person's name.
    if (!name) {
      if (id) setError('Enter a category name.');
      else setNameError('Enter a category name.');
      return;
    }
    if (name.length > 100) {
      if (id) setError('Keep the category name under 100 characters.');
      else setNameError('Keep the category name under 100 characters.');
      return;
    }
    setNameError('');
    const token = getAccessToken();
    if (!token) { setError('Sign in with an administrator account to manage categories.'); return; }
    setBusy(true);
    setError('');
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(id ? `${baseUrl}/services/categories/${id}` : `${baseUrl}/services/categories`, {
        method: id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to save category.');
      await onChanged();
      if (id) setEditingId(''); else setNewName('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save category.');
    } finally {
      setBusy(false);
    }
  }
  async function toggleCategory(category: CategoryRecord) {
    const token = getAccessToken();
    if (!token) { setError('Sign in with an administrator account to manage categories.'); return; }
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/services/categories/${category.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to update category.');
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update category.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="category-manager-title" onClick={onClose}>
      <section ref={dialogRef} className="modal-card service-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><h3 id="category-manager-title">Manage Categories</h3><button type="button" className="close-button" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="category-create-row">
          <input className="modal-input" aria-label="New category name" placeholder="New category name" value={newName}
            onChange={(event) => { setNewName(event.target.value); setNameError(''); }} maxLength={100}
            {...invalidField('category-new-name-error', nameError)} />
          <button type="button" className="primary-action" disabled={busy} onClick={() => void saveCategory()}>Add</button>
        </div>
        <FieldError id="category-new-name-error" message={nameError} />
        <ul className="category-list">{categories.map((category) => (
          <li key={category.id}>
            {editingId === category.id
              ? <><input className="modal-input" aria-label="Edit category name" value={editingName} onChange={(event) => setEditingName(event.target.value)} maxLength={100} /><button type="button" className="primary-action" disabled={busy} onClick={() => void saveCategory(category.id)}>Save</button><button type="button" className="secondary-action" onClick={() => setEditingId('')}>Cancel</button></>
              : <><span><strong>{category.name}</strong><small>{category.isActive ? 'Active' : 'Inactive'}</small></span><button type="button" className="link-button" onClick={() => { setEditingId(category.id); setEditingName(category.name); }}>Edit</button><button type="button" className="link-button" disabled={busy} onClick={() => void toggleCategory(category)}>{category.isActive ? 'Deactivate' : 'Activate'}</button></>}
          </li>
        ))}</ul>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary-action" onClick={onClose}>Close</button></div>
      </section>
    </div>
  );
}


function ConfirmModal({ title, message, confirmLabel, danger, onClose, onConfirm, onError }: {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  onError: (error: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogBehavior(onClose);
  async function confirm() {
    setBusy(true);
    try {
      const result = onConfirm();
      if (result instanceof Promise) {
        await result;
      }
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : 'The operation failed.');
    } finally { setBusy(false); }
  }
  return (
    <div className="modal-overlay confirm-layer" role="dialog" aria-modal="true" aria-labelledby="confirm-action-title" onClick={onClose}>
      <section ref={dialogRef} className="modal-card confirm-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><h3 id="confirm-action-title">{title}</h3><button type="button" className="close-button" aria-label="Close" onClick={onClose}>×</button></div>
        <p>{message}</p>
        <div className="modal-actions"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className={danger ? 'reject-action' : 'primary-action'} disabled={busy} onClick={() => void confirm()}>{busy ? 'Saving…' : confirmLabel}</button></div>
      </section>
    </div>
  );
}

function ResultModal({ success, title, message, onClose }: { success: boolean; title: string; message: string; onClose: () => void }) {
  const dialogRef = useDialogBehavior(onClose);
  return (
    <div className="modal-overlay result-layer" role="dialog" aria-modal="true" aria-labelledby="result-modal-title">
      <section ref={dialogRef} className="modal-card result-modal">
        <div className={`result-icon ${success ? 'success' : 'failure'}`} aria-hidden="true">{success ? '✓' : '!'}</div>
        <h3 id="result-modal-title">{title}</h3>
        <p>{message}</p>
        <div className="modal-actions"><button type="button" className="primary-action" onClick={onClose}>Continue</button></div>
      </section>
    </div>
  );
}

function AccountManagementPage() {
  const [rows, setRows, loadState] = useAccountData();
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<{ row: TableRow; nextStatus: 'ACTIVE' | 'DEACTIVATED' } | null>(null);
  const visibleRows = rows.filter((row) => row.role !== 'Customer' && `${row.user} ${row.email} ${row.role}`.toLowerCase().includes(search.toLowerCase()));

  async function updateAccountStatus(row: TableRow, nextStatus: 'ACTIVE' | 'DEACTIVATED') {
    if (!row.accountId) return;
    const token = getAccessToken();
    if (!token) {
      setStatusMessage('Sign in with an administrator account to update account access.');
      return;
    }

    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/accounts/${row.accountId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to update account access.');
      setRows((current) => current.map((item) => item.accountId === row.accountId
        ? { ...item, status: nextStatus === 'ACTIVE' ? 'Active' : 'Deactivated' }
        : item));
      setStatusMessage(`Account access set to ${nextStatus === 'ACTIVE' ? 'active' : 'deactivated'}.`);
    } catch (cause) {
      setStatusMessage(cause instanceof Error ? cause.message : 'Unable to update account access.');
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <>
      <div className="stats-grid four-col">
        <div className="stat-card compact-stat">
          <span>Total Accounts</span>
          <strong>{rows.length}</strong>
        </div>
        <div className="stat-card compact-stat">
          <span>Managers</span>
          <strong>{rows.filter((row) => row.role === 'Manager').length}</strong>
        </div>
        <div className="stat-card compact-stat">
          <span>Staff Members</span>
          <strong>{rows.filter((row) => row.role === 'Staff').length}</strong>
        </div>
        <div className="stat-card compact-stat">
          <span>Super Admins</span>
          <strong>{rows.filter((row) => row.role === 'Super Admin').length}</strong>
        </div>
      </div>

      <div className="accounts-layout">
        <section className="panel table-panel large-table">
          <div className="panel-header compact">
            <h3>User Accounts Directory</h3>
            {/* The action belongs to the table it acts upon, so it sits in
                the table's own toolbar beside the search field. */}
            <div className="panel-header-tools">
              <input aria-label="Search accounts" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, email or role..." className="search-input" />
              <button type="button" className="primary-button create-account-button" onClick={() => setShowCreateModal(true)}>Create New Account</button>
            </div>
          </div>
          {loadState === 'loading' && (
            <SkeletonRegion label="Loading accounts">
              <TableSkeleton rows={6} columns={5} />
            </SkeletonRegion>
          )}
          {loadState === 'error' && <p className="form-error" role="alert">Accounts could not be loaded. Check the backend connection and reload the page.</p>}
          {loadState === 'ready' && (
          <div className="table-scroll">
            <table role="table" className="responsive-table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">User / Email</th>
                  <th role="columnheader" scope="col">Role</th>
                  <th role="columnheader" scope="col">Status</th>
                  <th role="columnheader" scope="col">Last Login / Created</th>
                  <th role="columnheader" scope="col">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visibleRows.map((row) => (
                  <tr role="row" key={row.email}>
                    <td role="cell" data-label="User / Email" data-primary>
                      <div className="user-cell">
                        {/* Person marks are initials — gold on dark, hidden
                            from assistive technology with the name beside. */}
                        <CustomerAvatar name={row.user} />
                        <div>
                          <strong>{row.user}</strong>
                          <small>{row.email}</small>
                        </div>
                      </div>
                    </td>
                    <td role="cell" data-label="Role"><span className="role-badge">{row.role}</span></td>
                    <td role="cell" data-label="Status">
                      <span className={`status-badge ${row.status === 'Active' ? 'success' : row.status === 'Deactivated' ? 'danger' : 'warning'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td role="cell" data-label="Last Login / Created">{row.lastLogin}</td>
                    <td className="cell-actions" role="cell" data-label="Actions"><button type="button" className={`link-button${row.status === 'Active' ? ' danger-link' : ' approve-link'}`} disabled={!row.accountId} onClick={() => setPendingAction({ row, nextStatus: row.status === 'Active' ? 'DEACTIVATED' : 'ACTIVE' })}>{row.status === 'Active' ? 'Deactivate' : 'Activate'}</button></td>
                  </tr>
                ))}
                {visibleRows.length === 0 && <tr role="row"><td colSpan={5} className="cell-empty" role="cell" data-empty>{rows.length ? 'No accounts match this search.' : 'No account records are available for this session.'}</td></tr>}
              </tbody>
            </table>
          </div>
          )}
          {statusMessage && <p className="table-message" role="status">{statusMessage}</p>}
        </section>

        <aside className="panel side-panel">
          <div className="panel-header compact">
            <h3>Staff Access Overview</h3>
          </div>
          <ul className="log-list">
            <li><span className="log-dot green" /><div>Staff accounts only<small>Customer records remain available in appointments, payments, and service workflows.</small></div></li>
          </ul>
        </aside>
      </div>

      {pendingAction && (
        <ConfirmModal
          title={pendingAction.nextStatus === 'ACTIVE' ? 'Activate staff account?' : 'Deactivate staff account?'}
          message={pendingAction.nextStatus === 'ACTIVE'
            ? `Activate ${pendingAction.row.user} (${pendingAction.row.email}) and restore access to the staff portal?`
            : `Deactivate ${pendingAction.row.user} (${pendingAction.row.email}) and revoke access until reactivated?`}
          confirmLabel={pendingAction.nextStatus === 'ACTIVE' ? 'Activate account' : 'Deactivate account'}
          danger={pendingAction.nextStatus === 'DEACTIVATED'}
          onClose={() => setPendingAction(null)}
          onConfirm={() => void updateAccountStatus(pendingAction.row, pendingAction.nextStatus)}
          onError={(error) => setStatusMessage(error)}
        />
      )}
      {showCreateModal && <AccountCreationModal onClose={() => setShowCreateModal(false)} />}
    </>
  );
}

/** A schedule request, as the administrator sees it. */
interface ScheduleRequestRow {
  id: string;
  /** The staff profile the request belongs to. */
  staffId: string;
  /** The staff member's display name, resolved on the server. */
  requesterName: string | null;
  /** The email on the account the request belongs to. */
  requesterEmail: string | null;
  requestedDate: string;
  requestedStartTime: string | null;
  requestedEndTime: string | null;
  requestType: string;
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedAt: string | null;
  createdAt: string;
}

function StaffManagementPage() {
  const [rows, setRows, loadState] = useStaffData();
  const [scheduleRequests, setScheduleRequests] = useState<ScheduleRequestRow[]>([]);
  const [scheduleRequestsLoading, setScheduleRequestsLoading] = useState(true);
  const [scheduleRequestCount, setScheduleRequestCount] = useState(0);
  const [search, setSearch] = useState('');
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [employmentFilter, setEmploymentFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [accessFilter, setAccessFilter] = useState('all');
  const [accessNotice, setAccessNotice] = useState('');
  const [accessError, setAccessError] = useState('');
  const [accessChange, setAccessChange] = useState<{ row: StaffRow; next: 'ACTIVE' | 'DEACTIVATED' } | null>(null);
  const [credentials, setCredentials] = useState<StaffCredentials | null>(null);
  const [credentialError, setCredentialError] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);
  const [reviewingRequestId, setReviewingRequestId] = useState<string | null>(null);
  const [pendingReview, setPendingReview] = useState<{ request: ScheduleRequestRow; decision: 'approve' | 'reject' } | null>(null);

  const visibleRows = rows
    .filter((row) => `${row.user} ${row.email} ${row.role} ${row.schedule}`.toLowerCase().includes(search.toLowerCase()))
    .filter((row) => employmentFilter === 'all' || row.employment === employmentFilter)
    .filter((row) => availabilityFilter === 'all' || row.status === availabilityFilter)
    .filter((row) => accessFilter === 'all' || row.accountStatus === accessFilter);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const controller = new AbortController();
    apiFetch(`${baseUrl}/schedules/requests`, { signal: controller.signal, headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const payload = await response.json();
        if (response.ok) {
          const requests = (payload?.data?.scheduleRequests ?? []) as ScheduleRequestRow[];
          setScheduleRequests(requests);
          setScheduleRequestCount(requests.length);
        }
      })
      .catch(() => undefined)
      .finally(() => { if (!controller.signal.aborted) setScheduleRequestsLoading(false); });
    return () => controller.abort();
  }, []);

  /**
   * Load the schedule requests.
   *
   * The list is reloaded after a review so the status shown here is the
   * status the server recorded, including the requester's identity.
   */
  async function loadScheduleRequests() {
    const token = getAccessToken();
    if (!token) return;
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    try {
      const response = await apiFetch(`${baseUrl}/schedules/requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json();
      if (!response.ok) return;
      const requests = (payload?.data?.scheduleRequests ?? []) as ScheduleRequestRow[];
      setScheduleRequests(requests);
      setScheduleRequestCount(requests.length);
    } catch {
      /* The panel keeps the requests it already has. */
    }
  }

  /**
   * Approve or reject a schedule request.
   *
   * The requester is named in the confirmation, so the administrator is
   * acting on a request they can identify.
   */
  async function reviewScheduleRequest(request: ScheduleRequestRow, decision: 'approve' | 'reject') {
    const token = getAccessToken();
    if (!token) { setAccessError('Sign in with an administrator account to review requests.'); return; }
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    setReviewingRequestId(request.id);
    try {
      const response = await apiFetch(`${baseUrl}/schedules/requests/${request.id}/${decision}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json();
      if (!response.ok) {
        const message = payload?.message ?? 'The request could not be reviewed.';
        showToast('error', message);
        setAccessError(message);
        return;
      }
      showToast('success', `Request from ${request.requesterName ?? 'the staff member'} was ${decision === 'approve' ? 'approved' : 'rejected'}.`);
      await loadScheduleRequests();
    } catch {
      showToast('error', 'The request could not be reviewed.');
      setAccessError('The request could not be reviewed.');
    } finally {
      setReviewingRequestId(null);
      setPendingReview(null);
    }
  }

  /**
   * Change whether a staff account may sign in.
   *
   * This is the account's own lifecycle, and it is separate from the staff
   * work status. Deactivating an account blocks sign-in and leaves the staff
   * profile and its schedule in place.
   */
  async function changeAccountAccess(row: StaffRow, next: 'ACTIVE' | 'DEACTIVATED') {
    const token = getAccessToken();
    if (!token || !row.accountId) {
      setAccessError('Sign in with an administrator account to manage staff access.');
      return;
    }
    setSavingAccess(true);
    setAccessError('');
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/accounts/${row.accountId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: next }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? payload.message ?? 'The account status could not be changed.');
      setAccessChange(null);
      showToast('success', next === 'ACTIVE'
        ? `${row.user} can sign in again.`
        : `${row.user} can no longer sign in. Their staff profile and schedule are unchanged.`);
      window.location.reload();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'The account status could not be changed.';
      showToast('error', message);
      setAccessError(message);
    } finally {
      setSavingAccess(false);
    }
  }

  /**
   * Issue a temporary sign-in password for a staff account.
   *
   * The API stores a hash and never returns the original password, so the
   * administrator sets a new one. It is shown once, in the panel, and is not
   * written to any browser storage.
   */
  async function setCredentialsFor(row: StaffRow) {
    if (!row.accountId) return;
    setCredentialError('');
    setIssuing(true);
    try {
      const password = generateTemporaryPassword();
      await issueStaffPassword(row.accountId, password);
      setCredentials({ accountId: row.accountId, email: row.email, name: row.user, password });
    } catch (cause) {
      setCredentialError(cause instanceof Error ? cause.message : 'A temporary password could not be issued.');
    } finally {
      setIssuing(false);
    }
  }

  return (
    <>
      <div className="stats-grid four-col staff-metrics">
        <div className="stat-card compact-stat">
          <span>Total Staff</span>
          <strong>{rows.length}</strong>
        </div>
        <div className="stat-card compact-stat">
          <span>On Duty Today</span>
          <strong>{rows.filter((row) => row.status === 'Active').length}</strong>
        </div>
        <div className="stat-card compact-stat">
          <span>Day Off / Unavailable</span>
          <strong>{rows.filter((row) => row.status !== 'Active').length}</strong>
        </div>
        <div className="stat-card compact-stat">
          <span>Schedule Requests</span>
          <strong>{scheduleRequestCount}</strong>
        </div>
      </div>

      <section className="panel schedule-requests-panel">
        <div className="panel-header compact">
          <h3>Schedule Requests</h3>
          <span>{scheduleRequestCount} {scheduleRequestCount === 1 ? 'request' : 'requests'}</span>
        </div>
        {scheduleRequestsLoading ? (
          <SkeletonRegion label="Loading schedule requests">
            <ListSkeleton rows={3} />
          </SkeletonRegion>
        ) : scheduleRequests.length === 0 ? (
          <p className="empty-list">No schedule requests have been submitted.</p>
        ) : (
          <ul className="schedule-request-list">
            {scheduleRequests.map((request) => (
              <li key={request.id} className="schedule-request-item">
                <div className="schedule-request-who">
                  {/* The requester is named in words, not by an identifier,
                      so the administrator can tell whose request this is. */}
                  <strong>{request.requesterName ?? 'Unknown staff member'}</strong>
                  <small>{request.requesterEmail || 'No email on file'}</small>
                </div>
                <div className="schedule-request-what">
                  <span className="schedule-request-type">{request.requestType}</span>
                  <small className="schedule-request-when">
                    {formatRequestDate(request.requestedDate)}
                    {request.requestedStartTime && request.requestedEndTime
                      ? ` · ${request.requestedStartTime}–${request.requestedEndTime}`
                      : request.requestedStartTime ? ` · from ${request.requestedStartTime}` : ''}
                  </small>
                  {request.reason && <small className="schedule-request-reason">{request.reason}</small>}
                  <small className="schedule-request-submitted">Submitted {formatRequestDate(request.createdAt)}</small>
                </div>
                <span className={`status-badge ${request.status === 'APPROVED' ? 'success' : request.status === 'REJECTED' ? 'danger' : 'warning'}`}>
                  {request.status === 'APPROVED' ? 'Approved' : request.status === 'REJECTED' ? 'Rejected' : 'Pending'}
                </span>
                {/* Always rendered so the action track keeps its width whether
                    it holds buttons or only the settled status. */}
                <span className="schedule-request-actions">
                  {request.status === 'PENDING' && (
                    <>
                      <button type="button" className="link-button approve-link" disabled={reviewingRequestId === request.id} onClick={() => setPendingReview({ request, decision: 'approve' })}>Approve</button>
                      <button type="button" className="link-button danger-link" disabled={reviewingRequestId === request.id} onClick={() => setPendingReview({ request, decision: 'reject' })}>Reject</button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {accessNotice && <p className="form-hint" role="status">{accessNotice}</p>}
      {accessError && <p className="form-error" role="alert">{accessError}</p>}
      {credentialError && <p className="form-error" role="alert">{credentialError}</p>}
      {issuing && <p className="form-hint" role="status">Issuing a temporary password…</p>}

      <section className="panel table-panel large-table">
        <div className="panel-header compact staff-directory-header">
          <h3>Royal Salon Professional Staff Directory</h3>
          <div className="table-tools">
            <input aria-label="Search staff" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, email, role or schedule..." className="search-input" />
            <label className="sr-only" htmlFor="staff-filter-employment">Filter by employment type</label>
            <select id="staff-filter-employment" className="search-input" value={employmentFilter} onChange={(event) => setEmploymentFilter(event.target.value)}>
              <option value="all">All employment</option>
              <option value="Full Time">Full time</option>
              <option value="Part Time">Part time</option>
            </select>
            <label className="sr-only" htmlFor="staff-filter-availability">Filter by availability</label>
            <select id="staff-filter-availability" className="search-input" value={availabilityFilter} onChange={(event) => setAvailabilityFilter(event.target.value)}>
              <option value="all">All availability</option>
              <option value="Active">On duty</option>
              <option value="Day Off">Day off</option>
              <option value="On Vacation">Unavailable</option>
            </select>
            <label className="sr-only" htmlFor="staff-filter-access">Filter by account access</label>
            <select id="staff-filter-access" className="search-input" value={accessFilter} onChange={(event) => setAccessFilter(event.target.value)}>
              <option value="all">All access</option>
              <option value="Active">Can sign in</option>
              <option value="Deactivated">Cannot sign in</option>
            </select>
          </div>
        </div>
        {loadState === 'loading' && (
          <SkeletonRegion label="Loading the staff directory">
            <TableSkeleton rows={5} columns={4} />
          </SkeletonRegion>
        )}
        {loadState === 'error' && <p className="form-error" role="alert">The staff directory could not be loaded. Check the backend connection and reload the page.</p>}
        {loadState === 'ready' && (
        <div className="table-scroll">
          <table role="table" className="responsive-table staff-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">User / Email</th>
                <th role="columnheader" scope="col">Primary Role</th>
                <th role="columnheader" scope="col">Employment Type</th>
                <th role="columnheader" scope="col">Current Schedule</th>
                <th role="columnheader" scope="col">Account Access</th>
                <th role="columnheader" scope="col">Availability</th>
                <th role="columnheader" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {visibleRows.map((row) => (
                <tr role="row" key={row.email}>
                  <td role="cell" data-label="User / Email" data-primary>
                    <div className="user-cell">
                      <CustomerAvatar name={row.user} />
                      <div>
                        <strong>{row.user}</strong>
                        <small className="user-cell-email">{row.email}</small>
                      </div>
                    </div>
                  </td>
                  <td role="cell" data-label="Primary Role">{row.role}</td>
                  <td role="cell" data-label="Employment Type">{row.employment}</td>
                  <td role="cell" data-label="Current Schedule">{row.schedule}</td>
                  <td role="cell" data-label="Account Access">
                    <span className={`status-badge ${row.accountStatus === 'Active' ? 'success' : 'danger'}`}>
                      {row.accountStatus}
                    </span>
                  </td>
                  <td role="cell" data-label="Availability">
                    <span className={`status-badge ${row.status === 'Active' ? 'warning' : 'neutral'}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="staff-row-actions cell-actions" role="cell" data-label="Actions">
                    <button type="button" className="link-button" disabled={!row.id} onClick={() => row.id && setEditingStaff(row)}>Edit</button>
                    <button
                      type="button"
                      className={`link-button${row.accountStatus === 'Active' ? ' danger-link' : ' approve-link'}`}
                      disabled={!row.accountId}
                      onClick={() => row.accountId && setAccessChange({
                        row,
                        next: row.accountStatus === 'Active' ? 'DEACTIVATED' : 'ACTIVE',
                      })}
                    >
                      {row.accountStatus === 'Active' ? 'Deactivate' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && <tr role="row"><td colSpan={7} className="cell-empty" role="cell" data-empty>No staff records match this view.</td></tr>}
            </tbody>
          </table>
        </div>
        )}
      </section>

      {editingStaff && (
        <StaffEditModal
          key={editingStaff.id ?? editingStaff.email}
          staff={editingStaff}
          onClose={() => setEditingStaff(null)}
          onSaved={() => { setEditingStaff(null); window.location.reload(); }}
        />
      )}


      {credentials && (
        <StaffCredentialsPanel
          credentials={credentials}
          onClose={() => setCredentials(null)}
        />
      )}

      {pendingReview && (
        <ConfirmModal
          title={pendingReview.decision === 'approve' ? 'Approve schedule request?' : 'Reject schedule request?'}
          message={pendingReview.decision === 'approve'
            ? `Approve the ${pendingReview.request.requestType.toLowerCase()} request from ${pendingReview.request.requesterName ?? 'the staff member'}${pendingReview.request.requesterEmail ? ` (${pendingReview.request.requesterEmail})` : ''}?`
            : `Reject the ${pendingReview.request.requestType.toLowerCase()} request from ${pendingReview.request.requesterName ?? 'the staff member'}${pendingReview.request.requesterEmail ? ` (${pendingReview.request.requesterEmail})` : ''}?`}
          confirmLabel={pendingReview.decision === 'approve' ? 'Approve request' : 'Reject request'}
          danger={pendingReview.decision === 'reject'}
          onClose={() => { setPendingReview(null); }}
          onConfirm={() => void reviewScheduleRequest(pendingReview.request, pendingReview.decision)}
          onError={(error) => setAccessError(error)}
        />
      )}
      {accessChange && (
        <div className="modal-overlay confirm-layer" role="dialog" aria-modal="true" aria-labelledby="staff-access-confirm" onClick={() => setAccessChange(null)}>
          <section className="modal-card confirm-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3 id="staff-access-confirm">
                {accessChange.next === 'ACTIVE' ? 'Restore sign-in access?' : 'Deactivate sign-in access?'}
              </h3>
              <button type="button" className="close-button" aria-label="Close" onClick={() => setAccessChange(null)}>×</button>
            </div>
            <p>
              {accessChange.next === 'ACTIVE'
                ? `${accessChange.row.user} will be able to sign in to the staff dashboard again.`
                : `${accessChange.row.user} will no longer be able to sign in. Their staff profile, schedule and bookings are kept as they are.`}
            </p>
            <div className="modal-actions">
              <button type="button" className="secondary-action" disabled={savingAccess} onClick={() => setAccessChange(null)}>Cancel</button>
              <button
                type="button"
                className={accessChange.next === 'ACTIVE' ? 'approve-action' : 'reject-action'}
                disabled={savingAccess}
                onClick={() => void changeAccountAccess(accessChange.row, accessChange.next)}
              >
                {savingAccess ? 'Saving…' : accessChange.next === 'ACTIVE' ? 'Restore access' : 'Deactivate access'}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

type TimeOffRecord = {
  id: string;
  staffId: string;
  type: 'VACATION' | 'DAY_OFF';
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
};

/**
 * The values the staff editor works with, merged from three sources: the
 * directory row, the staff-profile record, and the sign-in account record.
 */
type StaffEditValues = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  primaryRole: string;
  position: string;
  bio: string;
  coveredRoles: string[];
  specialties: string[];
  showOnTeam: boolean;
  employmentType: 'FULL_TIME' | 'PART_TIME';
  workStatus: 'ON_DUTY' | 'DAY_OFF' | 'UNAVAILABLE';
  /** The permission role on the sign-in account. Shown, never edited here. */
  accountRole: string;
  photoUrl: string | null;
};

/**
 * Merge the directory row with the account and staff-profile records.
 *
 * A field counts as "known" only when a record actually carried it, so a
 * value that never loaded can never later be written back as an empty
 * string over a stored one: unknown fields are left out of the save.
 */
function mergeStaffEditValues(
  row: StaffRow,
  profile: Record<string, unknown> | null,
  account: Record<string, unknown> | null,
): { values: StaffEditValues; known: Set<string> } {
  const known = new Set<string>();
  // A present string wins over a fallback. An empty string is never treated
  // as loaded data, because a missing field and a cleared one arrive in the
  // same shape and clearing is the more dangerous guess.
  const text = (key: string, ...candidates: Array<unknown>): string => {
    for (const candidate of candidates) {
      if (typeof candidate === 'string' && candidate.length > 0) {
        known.add(key);
        return candidate;
      }
    }
    return '';
  };
  const list = (key: string, ...candidates: Array<unknown>): string[] => {
    for (const candidate of candidates) {
      if (Array.isArray(candidate) && candidate.length > 0) {
        known.add(key);
        return candidate.map((entry) => String(entry));
      }
    }
    return [];
  };
  const flag = (key: string, ...candidates: Array<unknown>): boolean => {
    for (const candidate of candidates) {
      if (typeof candidate === 'boolean') {
        known.add(key);
        return candidate;
      }
    }
    return false;
  };
  const employment = text('employmentType', profile?.employmentType, row.employment === 'Part Time' ? 'PART_TIME' : 'FULL_TIME');
  const work = text('workStatus', profile?.workStatus, row.status === 'Active' ? 'ON_DUTY' : row.status === 'On Vacation' ? 'UNAVAILABLE' : 'DAY_OFF');
  const profileSpecialties = profile ? staffSpecialtyIds(profile) : [];
  return {
    values: {
      firstName: text('firstName', profile?.firstName, row.firstName),
      lastName: text('lastName', profile?.lastName, row.lastName),
      phone: text('phone', profile?.phone, row.phone),
      email: text('email', account?.email, row.email === 'Email not available' ? '' : row.email),
      primaryRole: text('primaryRole', profile?.primaryRole, row.role),
      position: text('position', profile?.position, row.position),
      bio: text('bio', profile?.bio, row.bio),
      coveredRoles: list('coveredRoles',
        Array.isArray(profile?.coveredRoles) ? profile.coveredRoles : undefined,
        Array.isArray(row.coveredRoles) && row.coveredRoles.length > 0 ? row.coveredRoles : undefined),
      specialties: list('specialties',
        profileSpecialties.length > 0 ? profileSpecialties : undefined,
        Array.isArray(row.specialties) && row.specialties.length > 0 ? row.specialties : undefined),
      // The directory row coerces the flag to a boolean whether the payload
      // carried it or not, so only a payload that actually carried it (or a
      // true row value) marks the field as loaded.
      showOnTeam: flag('showOnTeam',
        typeof profile?.showOnTeam === 'boolean' ? profile.showOnTeam : undefined,
        row.showOnTeam ? true : undefined),
      employmentType: employment === 'PART_TIME' ? 'PART_TIME' : 'FULL_TIME',
      workStatus: work === 'ON_DUTY' ? 'ON_DUTY' : work === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'DAY_OFF',
      accountRole: text('accountRole', account?.role) || 'Unknown',
      photoUrl: ((profile?.photoUrl ?? profile?.photo ?? row.photoUrl ?? null) as string | null),
    },
    known,
  };
}

/** The account role, in the words the account pages use. */
function accountRoleLabel(role: string): string {
  return ({ ADMIN: 'Super Admin', MANAGER: 'Manager', STAFF: 'Staff', CUSTOMER: 'Customer' } as Record<string, string>)[role] ?? role;
}

function StaffEditModal({ staff, onClose, onSaved }: { staff: StaffRow; onClose: () => void; onSaved: () => void }) {
  const [timeOff, setTimeOff] = useState<TimeOffRecord[]>([]);
  const [showTimeOff, setShowTimeOff] = useState(false);
  const [editingTimeOff, setEditingTimeOff] = useState<TimeOffRecord | null>(null);
  const [timeOffUnavailable, setTimeOffUnavailable] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingTimeOff, setLoadingTimeOff] = useState(false);
  const [schedule, setSchedule] = useState(normalizeWeeklySchedule());
  const [scheduleError, setScheduleError] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  // Row ids per weekday: PATCH/DELETE take a schedule-ROW id (never the staff
  // id), so the save diff needs the rows the API actually returned.
  const scheduleRowsRef = useRef<Map<number, ScheduleRowLite>>(new Map());
  const reloadScheduleRows = useCallback(async () => {
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const response = await apiFetch(`${baseUrl}/schedules/staff`, { headers: { ...authHeader(getAccessToken()) } });
    const payload = await response.json().catch(() => null);
    const rows = ((payload?.data?.staffSchedules ?? []) as Array<Record<string, unknown>>)
      .filter((row) => row.staffId === staff.id);
    const byDay = new Map<number, ScheduleRowLite>();
    for (const row of rows) {
      const day = Number(row?.dayOfWeek ?? 0);
      if (day < 1 || day > 7) continue;
      const lite: ScheduleRowLite = {
        id: String(row.id),
        isActive: Boolean(row.isActive ?? true),
        startTime: String(row.startTime ?? ''),
        endTime: String(row.endTime ?? ''),
      };
      const existing = byDay.get(day);
      if (!existing || (!existing.isActive && lite.isActive)) byDay.set(day, lite);
    }
    scheduleRowsRef.current = byDay;
    setSchedule(normalizeWeeklySchedule(rows));
  }, [staff.id]);

  // The form works from the account and staff-profile records themselves, so
  // every field shows what the server actually stores for this member.
  const [recordState, setRecordState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [recordError, setRecordError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [values, setValues] = useState<StaffEditValues>(() => mergeStaffEditValues(staff, null, null).values);
  const knownRef = useRef<Set<string>>(new Set());
  const touchedRef = useRef<Set<string>>(new Set());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [specialtyError, setSpecialtyError] = useState('');
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const photoRef = useRef<ImageUploadHandle | null>(null);
  const dialogRef = useDialogBehavior(onClose);

  // Role changes are an administrator action. Every other editor sees the
  // role as read-only text; the field still submits its stored value.
  const viewerRole = currentSession(getAccessToken())?.role ?? null;
  const canChangeRole = viewerRole === 'ADMIN';

  function setField<K extends keyof StaffEditValues>(field: K, value: StaffEditValues[K]) {
    touchedRef.current.add(field);
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  // Load the authoritative account and staff-profile records once per open.
  // A late response for an earlier member is dropped, and a failed load shows
  // a friendly message with a retry instead of an empty form.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRecordState('loading');
    setRecordError('');
    void (async () => {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const headers = { ...authHeader(getAccessToken()) };
      const [profileResult, accountResult] = await Promise.allSettled([
        apiFetch(`${baseUrl}/staff/${staff.id}`, { signal: controller.signal, headers }),
        staff.accountId
          ? apiFetch(`${baseUrl}/accounts/${staff.accountId}`, { signal: controller.signal, headers })
          : Promise.resolve(null),
      ]);
      if (!active) return;
      const profileResponse = profileResult.status === 'fulfilled' ? profileResult.value : null;
      if (!profileResponse || !profileResponse.ok) {
        setRecordState('error');
        setRecordError("We couldn't load this staff member's details. Check the connection and try again.");
        return;
      }
      const profilePayload = await profileResponse.json().catch(() => null);
      const accountResponse = accountResult.status === 'fulfilled' ? accountResult.value : null;
      const accountPayload = accountResponse && accountResponse.ok
        ? await accountResponse.json().catch(() => null)
        : null;
      if (!active) return;
      const merged = mergeStaffEditValues(
        staff,
        (profilePayload?.data ?? null) as Record<string, unknown> | null,
        (accountPayload?.data ?? null) as Record<string, unknown> | null,
      );
      knownRef.current = merged.known;
      touchedRef.current = new Set();
      setValues(merged.values);
      setRecordState('ready');
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [staff, reloadNonce]);

  // The specialties offered are the service categories, so a staff member is
  // marked against the catalogue the studio actually sells.
  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    const controller = new AbortController();
    apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/services/categories`, {
      signal: controller.signal,
      headers: { ...authHeader(token) },
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok) return;
        const rows = (payload?.data?.categories ?? []) as Array<{ id: string; name: string; isActive?: boolean }>;
        setCategories(rows.filter((category) => category.isActive !== false).map((category) => ({ id: String(category.id), name: String(category.name) })));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    // The time-off endpoint does not exist on the configured backend.
    setTimeOffUnavailable(true);
    setLoadingTimeOff(false);
  }, []);

  useEffect(() => {
    reloadScheduleRows().catch(() => {
      setScheduleError("We couldn't load the schedule right now. Your existing information has been preserved. Please try again.");
    });
  }, [reloadScheduleRows]);

  /**
   * Check the fields of the staff editor.
   *
   * A name is checked as a name, the phone number as a Philippine mobile
   * number, and the role as a short piece of text. The values are checked
   * whole, so a pasted value is caught as well as a typed one.
   */
  function collectFieldErrors(): Record<string, string> {
    const errors: Record<string, string> = {};
    const firstName = values.firstName.trim();
    const lastName = values.lastName.trim();
    const phone = values.phone.trim();
    const primaryRole = values.primaryRole.trim();
    if (!firstName) errors.firstName = 'Enter a first name.';
    else if (!isValidPersonName(firstName)) errors.firstName = personNameMessage(firstName);
    if (!lastName) errors.lastName = 'Enter a last name.';
    else if (!isValidPersonName(lastName)) errors.lastName = personNameMessage(lastName);
    if (phone && !isValidPhilippineMobile(phone)) errors.phone = PHONE_MESSAGE;
    if (!primaryRole) errors.primaryRole = 'Enter a primary role.';
    else if (primaryRole.length > 100) errors.primaryRole = 'Keep the role under 100 characters.';
    if (values.position.trim().length > 100) errors.position = 'Keep the position under 100 characters.';
    if (values.bio.trim().length > 1000) errors.bio = 'Keep the bio under 1000 characters.';
    return errors;
  }

  /** Re-check one field, once the reader has left it. */
  function recheckField(field: keyof StaffEditValues) {
    if (!Object.prototype.hasOwnProperty.call(fieldErrors, field)) return;
    const errors = collectFieldErrors();
    setFieldErrors((current) => {
      const next = { ...current };
      if (errors[field]) next[field] = errors[field];
      else delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = collectFieldErrors();
    setFieldErrors(errors);
    // Showing a profile on the team page needs at least one specialty, so the
    // page never lists someone with nothing they are known for.
    const specialtyMessage = values.showOnTeam && values.specialties.length === 0
      ? 'Select at least one specialty when the profile is shown on the team page.'
      : '';
    setSpecialtyError(specialtyMessage);
    if (Object.keys(errors).length > 0 || specialtyMessage) {
      // The dialog stays open and keeps what was typed.
      for (const field of ['firstName', 'lastName', 'phone', 'primaryRole', 'position', 'bio'] as const) {
        if (!errors[field]) continue;
        dialogRef.current?.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
        break;
      }
      return;
    }
    const token = getAccessToken();
    if (!token) { setError('Sign in with an administrator account to edit staff.'); return; }
    setSubmitting(true);
    setError('');
    // Optional profile fields travel only when a record actually carried
    // them or the editor changed them. A field that never loaded is left out
    // of the request entirely, so saving can never blank a stored value.
    const known = knownRef.current;
    const touched = touchedRef.current;
    const optional = (field: keyof StaffEditValues) => known.has(field) || touched.has(field);
    const body: Record<string, unknown> = {
      // The first name is immutable after account creation; the stored value
      // is echoed back unchanged, which is exactly what the API accepts.
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone.trim(),
      primaryRole: values.primaryRole.trim(),
      employmentType: values.employmentType,
      workStatus: values.workStatus,
    };
    // The API requires a non-empty position when one is set, so an empty
    // field means "keep the stored one", never "erase it".
    if (values.position.trim()) body.position = values.position.trim();
    if (optional('bio')) body.bio = values.bio.trim();
    if (optional('coveredRoles')) body.coveredRoles = values.coveredRoles;
    if (optional('showOnTeam')) body.showOnTeam = values.showOnTeam;
    if (optional('specialties') || (values.showOnTeam && values.specialties.length > 0)) body.specialties = values.specialties;
    try {
      const response = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/staff/${staff.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader(token) },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to save staff changes.');

      // The photo is stored against the staff row, so it is uploaded after the
      // profile fields are saved.
      if (photoRef.current?.hasPendingFile()) {
        try {
          await photoRef.current.upload(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/staff/${staff.id}/photo`);
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'The photo could not be uploaded.';
          showToast('error', message);
          setError(message);
          setSubmitting(false);
          return;
        }
      }
      showToast('success', 'Staff profile updated successfully.');
      onSaved();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to save staff changes.';
      showToast('error', message);
      setError(message);
      setSubmitting(false);
    }
  }

  async function saveSchedule() {
    const token = getAccessToken();
    if (!token) { setScheduleError('Your session has expired. Please sign in again.'); return; }
    for (const day of schedule) {
      if (day.enabled && (!day.startTime || !day.endTime || !isValidTimeRange(day.startTime, day.endTime))) {
        setScheduleError(`${weekDayLabels[day.dayOfWeek - 1]}: Set valid start and end times (start must be before end).`);
        return;
      }
    }
    setScheduleError('');
    setSavingSchedule(true);
    // The API works per schedule row: POST creates one weekday (with the
    // required future effectiveFrom), PATCH edits/deactivates an existing row
    // BY ROW ID. The weekly grid is diffed against the rows the API returned.
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      let changed = 0;
      for (const day of schedule) {
        const row = scheduleRowsRef.current.get(day.dayOfWeek);
        if (day.enabled) {
          if (!row) {
            await callScheduleApi('POST', `${baseUrl}/schedules/staff`, {
              staffId: staff.id,
              dayOfWeek: day.dayOfWeek,
              startTime: day.startTime,
              endTime: day.endTime,
              effectiveFrom: nextWeekdayIso(day.dayOfWeek),
              isActive: true,
            }, token);
            changed++;
          } else if (!row.isActive || row.startTime !== day.startTime || row.endTime !== day.endTime) {
            await callScheduleApi('PATCH', `${baseUrl}/schedules/staff/${row.id}`, {
              startTime: day.startTime,
              endTime: day.endTime,
              isActive: true,
            }, token);
            changed++;
          }
        } else if (row?.isActive) {
          await callScheduleApi('PATCH', `${baseUrl}/schedules/staff/${row.id}`, { isActive: false }, token);
          changed++;
        }
      }
      await reloadScheduleRows();
      showToast(changed > 0 ? 'success' : 'info', changed > 0 ? 'Schedule updated successfully.' : 'No schedule changes to save.');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "We couldn't save this schedule. Please try again.";
      showToast('error', message);
      setScheduleError(message);
    } finally {
      setSavingSchedule(false);
    }
  }

  function updateScheduleDay(dayOfWeek: number, field: 'enabled' | 'startTime' | 'endTime', value: boolean | string) {
    setSchedule((current) => current.map((day) => day.dayOfWeek === dayOfWeek ? { ...day, [field]: value } : day));
  }

  async function saveTimeOff(values: Omit<TimeOffRecord, 'id' | 'staffId'>, existing: TimeOffRecord | null) {
    const token = getAccessToken();
    if (!token) {
      showToast('error', 'Sign in with an administrator account to manage time off.');
      throw new Error('Sign in with an administrator account to manage time off.');
    }
    const response = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/staff/${staff.id}/time-off${existing ? `/${existing.id}` : ''}`, {
      method: existing ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader(token) },
      body: JSON.stringify(values),
    });
    const payload = await response.json();
    if (!response.ok) {
      const message = payload.message ?? 'Unable to save time off.';
      showToast('error', message);
      throw new Error(message);
    }
    const saved = payload?.data?.timeOff as TimeOffRecord;
    setTimeOff((current) => (existing
      ? current.map((entry) => entry.id === existing.id ? saved : entry)
      : [...current, saved]).sort((left, right) => left.startDate.localeCompare(right.startDate)));
    setShowTimeOff(false);
    setEditingTimeOff(null);
    showToast('success', existing ? 'Time off updated.' : 'Time off added.');
  }

  async function removeTimeOff(entry: TimeOffRecord) {
    const token = getAccessToken();
    if (!token) {
      showToast('error', 'Sign in with an administrator account to manage time off.');
      setError('Sign in with an administrator account to manage time off.');
      return;
    }
    const response = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/staff/${staff.id}/time-off/${entry.id}`, {
      method: 'DELETE',
      headers: { ...authHeader(token) },
    });
    const payload = await response.json();
    if (!response.ok) {
      const message = payload.message ?? 'Unable to remove time off.';
      showToast('error', message);
      setError(message);
      return;
    }
    setTimeOff((current) => current.filter((item) => item.id !== entry.id));
    showToast('success', 'Time off removed.');
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="staff-edit-title" onClick={onClose}>
      <section ref={dialogRef} className="modal-card staff-edit-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h3 id="staff-edit-title">Edit Staff Account</h3>
          <button type="button" className="close-button" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {recordState === 'loading' && (
          <SkeletonRegion label="Loading the staff record">
            <ListSkeleton rows={5} />
          </SkeletonRegion>
        )}
        {recordState === 'error' && (
          <div className="staff-record-error" role="alert">
            <strong>This staff record could not be loaded</strong>
            <p>{recordError}</p>
            <div className="modal-actions">
              <button type="button" className="secondary-action" onClick={onClose}>Close</button>
              <button type="button" className="primary-action" onClick={() => setReloadNonce((nonce) => nonce + 1)}>Try again</button>
            </div>
          </div>
        )}
        {recordState === 'ready' && (
        <>
        <div className="staff-edit-content">
          <form id="staff-edit-form" className="staff-account-form" onSubmit={handleSubmit} noValidate>
            <h4>Staff Account Information</h4>
            <p className="form-hint">{values.email || 'No email on file'} · {accountRoleLabel(values.accountRole)}</p>
            <div className="form-section">
              <h5 className="form-section-title">Identity and contact</h5>
              <div className="form-grid">
                <label className="field-label">FIRST NAME
                  {/* The first name is fixed at account creation. It is read
                      only, shows the stored value, and still submits it. */}
                  <input className="modal-input" name="firstName" value={values.firstName} readOnly required maxLength={100}
                    autoComplete="given-name"
                    {...invalidField('staff-edit-first-name-error', fieldErrors.firstName)} />
                  <FieldError id="staff-edit-first-name-error" message={fieldErrors.firstName} />
                </label>
                <label className="field-label">LAST NAME
                  <input className="modal-input" name="lastName" value={values.lastName} onChange={(event) => setField('lastName', event.target.value)} required maxLength={100}
                    autoComplete="family-name" placeholder="e.g. Santos"
                    onBlur={() => recheckField('lastName')}
                    {...invalidField('staff-edit-last-name-error', fieldErrors.lastName)} />
                  <FieldError id="staff-edit-last-name-error" message={fieldErrors.lastName} />
                </label>
              </div>
              <p className="form-hint">First names are set when the account is created and cannot be changed.</p>
              <label className="field-label">PHONE
                <input className="modal-input" name="phone" type="tel" value={values.phone} onChange={(event) => setField('phone', event.target.value)} maxLength={30}
                  inputMode="tel" autoComplete="tel" placeholder="+63 912 345 6789"
                  onBlur={() => recheckField('phone')}
                  {...invalidField('staff-edit-phone-error', fieldErrors.phone)} />
                <FieldError id="staff-edit-phone-error" message={fieldErrors.phone} />
              </label>
            </div>

            <div className="form-section">
              <h5 className="form-section-title">Staff profile</h5>
              <label className="field-label">POSITION
                <input className="modal-input" name="position" value={values.position} onChange={(event) => setField('position', event.target.value)} maxLength={100}
                  placeholder="e.g. Senior Stylist"
                  onBlur={() => recheckField('position')}
                  {...invalidField('staff-edit-position-error', fieldErrors.position)} />
                <FieldError id="staff-edit-position-error" message={fieldErrors.position} />
              </label>
              <label className="field-label">BIO
                <textarea className="modal-input" name="bio" value={values.bio} onChange={(event) => setField('bio', event.target.value)} rows={3} maxLength={1000}
                  placeholder="e.g. Senior stylist specialising in balayage and bridal looks"
                  onBlur={() => recheckField('bio')}
                  {...invalidField('staff-edit-bio-error', fieldErrors.bio)} />
                <FieldError id="staff-edit-bio-error" message={fieldErrors.bio} />
              </label>
              <TagMultiSelect
                label="COVERED ROLES"
                hint="Roles this staff member can step into. Pick from the list or add your own."
                options={COVERED_ROLE_VOCABULARY}
                value={values.coveredRoles}
                onChange={(next) => setField('coveredRoles', next)}
              />
              <CheckboxMultiSelect
                label="SPECIALTIES"
                options={categories}
                value={values.specialties}
                onChange={(next) => { setField('specialties', next); if (next.length > 0) setSpecialtyError(''); }}
                errorId="staff-edit-specialties-error"
                errorMessage={specialtyError}
              />
              <ToggleSwitch
                label="Show on team page"
                hint="List this staff member on the public team page."
                checked={values.showOnTeam}
                onChange={(next) => {
                  setField('showOnTeam', next);
                  if (!next) setSpecialtyError('');
                }}
              />
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}
          </form>

          {/* The side column stacks the compact sections and the Vacation
              panel beside the account form, so the form fields keep a
              comfortable width and the right column is not mostly empty. */}
          <div className="staff-edit-side">
            <div className="form-section">
              <ImageUploadField ref={photoRef} label="STAFF PHOTO" idPrefix="staff-photo" initialUrl={values.photoUrl} />
            </div>
            <div className="form-section">
              <h5 className="form-section-title">Work details</h5>
              <div className="form-grid">
                <label className="field-label">EMPLOYMENT TYPE
                  <select className="modal-input" name="employmentType" value={values.employmentType} onChange={(event) => setField('employmentType', event.target.value === 'PART_TIME' ? 'PART_TIME' : 'FULL_TIME')}>
                    <option value="FULL_TIME">Full Time</option>
                    <option value="PART_TIME">Part Time</option>
                  </select>
                </label>
                <label className="field-label">WORK STATUS
                  <select className="modal-input" name="workStatus" value={values.workStatus} onChange={(event) => setField('workStatus', event.target.value === 'ON_DUTY' ? 'ON_DUTY' : event.target.value === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'DAY_OFF')}>
                    <option value="ON_DUTY">On Duty</option>
                    <option value="DAY_OFF">Day Off</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="form-section">
              <h5 className="form-section-title">Permissions</h5>
              <label className="field-label">PRIMARY ROLE
                {canChangeRole ? (
                  <input className="modal-input" name="primaryRole" value={values.primaryRole} onChange={(event) => setField('primaryRole', event.target.value)} required maxLength={100}
                    placeholder="e.g. Senior Stylist"
                    onBlur={() => recheckField('primaryRole')}
                    {...invalidField('staff-edit-primary-role-error', fieldErrors.primaryRole)} />
                ) : (
                  <input className="modal-input" name="primaryRole" value={values.primaryRole} readOnly
                    {...invalidField('staff-edit-primary-role-error', fieldErrors.primaryRole)} />
                )}
                <FieldError id="staff-edit-primary-role-error" message={fieldErrors.primaryRole} />
              </label>
              <span className="field-label">ACCOUNT ROLE</span>
              <p className="readonly-text">{accountRoleLabel(values.accountRole)}</p>
              {!canChangeRole && <p className="form-hint">Only administrators can change roles.</p>}
            </div>

          <div className="panel time-off-panel">
            <div className="panel-header"><div><h4>Vacation &amp; Day Off</h4><p>Set date-based availability for this staff account.</p></div><button type="button" className="primary-button" disabled={timeOffUnavailable} onClick={() => { setEditingTimeOff(null); setShowTimeOff(true); }}>+ Add Vacation / Day Off</button></div>
            {timeOffUnavailable && <p className="form-hint">Date-specific time off is not supported by the configured backend. The development demo stores these entries locally.</p>}
            {loadingTimeOff && (
              <SkeletonRegion label="Loading time-off entries">
                <ListSkeleton rows={2} />
              </SkeletonRegion>
            )}
            {!loadingTimeOff && timeOff.length === 0 && <p className="empty-list">No vacation or day-off entries recorded.</p>}
            {timeOff.length > 0 && <div className="time-off-list">{timeOff.map((entry) => (
              <div className="time-off-row" key={entry.id}>
                <div><strong>{entry.type === 'VACATION' ? 'Vacation' : 'Day Off'}</strong><span>{entry.startDate === entry.endDate ? entry.startDate : `${entry.startDate} – ${entry.endDate}`}{entry.startTime && entry.endTime ? ` · ${entry.startTime}–${entry.endTime}` : ' · All day'}</span></div>
                <button type="button" className="link-button" disabled={timeOffUnavailable} onClick={() => { setEditingTimeOff(entry); setShowTimeOff(true); }}>Edit</button>
                <button type="button" className="link-button danger-link" disabled={timeOffUnavailable} onClick={() => void removeTimeOff(entry)}>Remove</button>
              </div>
            ))}</div>}
            {notice && <p className="table-message" role="status">{notice}</p>}
            {showTimeOff && <TimeOffModal entry={editingTimeOff} onClose={() => { setShowTimeOff(false); setEditingTimeOff(null); }} onSave={saveTimeOff} />}
          </div>
          </div>

          <div className="panel scheduling-rules-panel">
            <div className="panel-header">
              <div>
                <h4>Scheduling Rules</h4>
                <p>The hours this staff member is available each week.</p>
              </div>
            </div>
            <div className="staff-schedule-section">
              <span className="field-label">WEEKLY SCHEDULE</span>
              <div className="schedule-grid">
                {schedule.map((day) => (
                  <div key={day.dayOfWeek} className={`schedule-day${day.enabled ? ' enabled' : ''}`}>
                    <label className="schedule-day-header">
                      <input type="checkbox" checked={day.enabled} onChange={(e) => updateScheduleDay(day.dayOfWeek, 'enabled', e.target.checked)} />
                      <span>{weekDayLabels[day.dayOfWeek - 1]}</span>
                    </label>
                    {day.enabled && (
                      /* Each field carries its own visible label. A native
                         time control shows only the digits, so without a
                         label the administrator cannot tell which of the two
                         fields is the start and which is the end. */
                      <div className="schedule-day-times">
                        <label className="schedule-time-field">
                          <span className="schedule-time-label">Start</span>
                          <input type="time" className="modal-input" value={day.startTime} onChange={(e) => updateScheduleDay(day.dayOfWeek, 'startTime', e.target.value)} aria-label={`${weekDayLabels[day.dayOfWeek - 1]} start time`} />
                        </label>
                        <label className="schedule-time-field">
                          <span className="schedule-time-label">End</span>
                          <input type="time" className="modal-input" value={day.endTime} onChange={(e) => updateScheduleDay(day.dayOfWeek, 'endTime', e.target.value)} aria-label={`${weekDayLabels[day.dayOfWeek - 1]} end time`} />
                        </label>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {scheduleError && <p className="form-error" role="alert">{scheduleError}</p>}
              <button type="button" className="secondary-action" onClick={saveSchedule} disabled={savingSchedule}>{savingSchedule ? 'Saving…' : 'Save Schedule'}</button>
            </div>
          </div>

        </div>

        {/* The footer belongs to the whole dialog, so it pins across the
            full modal width; the submit button targets the form by id. */}
        <div className="modal-actions">
          <button type="button" className="secondary-action" onClick={onClose}>Cancel</button>
          <button type="submit" form="staff-edit-form" className="primary-action" disabled={submitting}>{submitting ? 'Saving…' : 'Save Changes'}</button>
        </div>
        </>
        )}
      </section>
    </div>
  );
}

function TimeOffModal({ entry, onClose, onSave }: {
  entry: TimeOffRecord | null;
  onClose: () => void;
  onSave: (values: Omit<TimeOffRecord, 'id' | 'staffId'>, existing: TimeOffRecord | null) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogBehavior<HTMLFormElement>(onClose);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const startDate = String(form.get('startDate') ?? '');
    const endDate = String(form.get('endDate') ?? '');
    const startTime = String(form.get('startTime') ?? '') || null;
    const endTime = String(form.get('endTime') ?? '') || null;
    if (!startDate || !endDate) { setError('Enter both the start date and the end date.'); return; }
    if (startDate > endDate) { setError('The end date must be on or after the start date.'); return; }
    if ((startTime === null) !== (endTime === null)) { setError('Enter both start and end times, or leave both blank for all day.'); return; }
    if (startTime && endTime && !isValidTimeRange(startTime, endTime)) { setError(TIME_RANGE_MESSAGE); return; }
    setBusy(true);
    setError('');
    try {
      await onSave({
        type: String(form.get('type')) as TimeOffRecord['type'],
        startDate,
        endDate,
        startTime,
        endTime,
      }, entry);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save time off.');
      setBusy(false);
    }
  }
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="time-off-title" onClick={onClose}>
      <form ref={dialogRef} className="modal-card service-modal" onSubmit={submit} onClick={(event) => event.stopPropagation()} noValidate>
        <div className="modal-header"><h3 id="time-off-title">{entry ? 'Edit Time Off' : 'Add Vacation / Day Off'}</h3><button type="button" className="close-button" aria-label="Close" onClick={onClose}>×</button></div>
        <label className="field-label">TYPE<select className="modal-input" name="type" defaultValue={entry?.type ?? 'VACATION'}><option value="VACATION">Vacation</option><option value="DAY_OFF">Day Off</option></select></label>
        <div className="form-grid">
          <label className="field-label">START DATE<input className="modal-input" name="startDate" type="date" defaultValue={entry?.startDate ?? ''} required /></label>
          <label className="field-label">END DATE<input className="modal-input" name="endDate" type="date" defaultValue={entry?.endDate ?? ''} required /></label>
        </div>
        <p className="form-hint">Leave both time fields blank to block the full day.</p>
        <div className="form-grid">
          <label className="field-label">START TIME<input className="modal-input" name="startTime" type="time" defaultValue={entry?.startTime ?? ''} /></label>
          <label className="field-label">END TIME<input className="modal-input" name="endTime" type="time" defaultValue={entry?.endTime ?? ''} /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy ? 'Saving…' : entry ? 'Save Changes' : 'Add Time Off'}</button></div>
      </form>
    </div>
  );
}

function AppointmentPage() {
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentRow | null>(null);
  const [confirmation, setConfirmation] = useState<{ appointment: AppointmentRow; status: string } | null>(null);
  // Background refresh is skipped entirely while a dialog is open, so a
  // poll response can never overwrite the appointment being reviewed.
  const { appointments, setAppointments, loading: appointmentsLoading } = useAppointmentsQuery({
    paused: selectedAppointment !== null || confirmation !== null,
  });
  const [month, setMonth] = useState(() => {
    const [year, monthNumber] = currentManilaMonthKey().split('-').map(Number);
    return new Date(year, monthNumber - 1, 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => currentManilaDateKey());
  const [message, setMessage] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'other' | (typeof SIDEBAR_STATUS_ORDER)[number]>('all');
  const token = getAccessToken();
  const navigate = useNavigate();
  const closeAppointmentDetail = useCallback(() => setSelectedAppointment(null), []);
  const appointmentDialogRef = useDialogBehavior<HTMLElement>(closeAppointmentDetail, selectedAppointment !== null);
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const calendarCells = Array.from({ length: Math.ceil((monthStart.getDay() + daysInMonth) / 7) * 7 }, (_, index) => {
    const day = index - monthStart.getDay() + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });
  const todayKey = currentManilaDateKey();
  const daysInMonthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const monthAppointments = appointments.filter((item) => item.appointmentDate.startsWith(daysInMonthPrefix));
  const monthStatusSequence = ['CONFIRMED', 'COMPLETED', 'CANCELLED', 'RESERVED', 'NO_SHOW'] as const;
  const monthStatusCounts = new Map(monthStatusSequence.map((status) => [status, monthAppointments.filter((item) => item.status === status).length]));
  // The axis is every day of the selected month, so the line shows how the
  // month fills in rather than a summary of what it ended up as.
  const monthAxis: LineAxisPoint[] = (() => {
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        key,
        label: String(day),
        fullLabel: new Date(month.getFullYear(), month.getMonth(), day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      };
    });
  })();
  // One line per state that actually occurs in the month, so there is no
  // flat line sitting on the baseline for a state that never happens. Each
  // line takes the colour of the badge for that state.
  const monthStatusSeries: LineSeries[] = monthStatusSequence
    .filter((status) => (monthStatusCounts.get(status) ?? 0) > 0)
    .map((status) => ({
      key: status,
      label: appointmentStatusText(status),
      color: `--chart-${APPOINTMENT_CHART_COLOR[status] ?? status.toLowerCase()}`,
      values: Object.fromEntries(monthAxis.map((point) => [
        point.key,
        monthAppointments.filter((item) => item.appointmentDate === point.key && item.status === status).length,
      ])),
    }));
  const selectedAppointments = appointments
    .filter((item) => item.appointmentDate === selectedDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const allAppointments = [...appointments].sort((a, b) => {
    const dateCompare = a.appointmentDate.localeCompare(b.appointmentDate);
    return dateCompare !== 0 ? dateCompare : a.startTime.localeCompare(b.startTime);
  });
  const sidebarSections = SIDEBAR_STATUS_ORDER
    .map((status) => ({ status, items: allAppointments.filter((appt) => appt.status === status) }))
    .filter((section) => section.items.length > 0);
  const unlistedAppointments = allAppointments.filter((appt) => !(SIDEBAR_STATUS_ORDER as readonly string[]).includes(appt.status));
  const sidebarFilterButtons = [
    { key: 'all' as const, label: 'All', count: allAppointments.length },
    ...(unlistedAppointments.length > 0 ? [{ key: 'other' as const, label: 'Other', count: unlistedAppointments.length }] : []),
    ...SIDEBAR_STATUS_ORDER.map((status) => ({
      key: status as (typeof SIDEBAR_STATUS_ORDER)[number] | 'other',
      label: appointmentStatusText(status),
      count: allAppointments.filter((appt) => appt.status === status).length,
    })),
  ];
  const visibleSections: { status: (typeof SIDEBAR_STATUS_ORDER)[number] | null; items: AppointmentRow[] }[] =
    statusFilter === 'all'
      ? [...sidebarSections, ...(unlistedAppointments.length > 0 ? [{ status: null as null, items: unlistedAppointments }] : [])]
      : statusFilter === 'other'
        ? [{ status: null as null, items: unlistedAppointments }]
        : sidebarSections.filter((section) => section.status === statusFilter);

  function handleSidebarClick(appointment: AppointmentRow) {
    setSelectedDate(appointment.appointmentDate);
    const date = new Date(`${appointment.appointmentDate}T12:00:00`);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelectedAppointment(appointment);
  }

  async function changeAppointmentStatus(appointment: AppointmentRow, status: string) {
    if (!appointment.id || !token) {
      setMessage('Sign in with an administrator account to update appointments.');
      return;
    }
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/appointments/${appointment.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to update appointment status.');
      const updated = { ...appointment, status: payload.data.appointment.status };
      setAppointments((current) => current.map((item) => item.id === appointment.id ? updated : item));
      setSelectedAppointment((current) => current?.id === appointment.id ? updated : current);
      setConfirmation(null);
      setMessage(`Appointment ${appointment.code} updated to ${appointmentStatusText(status).toLowerCase()}.`);
    } catch (cause) {
      throw cause instanceof Error ? cause : new Error('Unable to update appointment status.');
    }
  }

  function moveCalendarMonth(offset: number) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(nextMonth);
    setSelectedDate(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}-01`);
  }

  function handleComplete(appointment: AppointmentRow) {
    navigate('/payments', { state: { completeAppointmentId: appointment.id, appointmentCode: appointment.code } });
  }

  return (
    <div className="appointment-layout">
      <aside className="appointment-sidebar">
        <div className="sidebar-filters" role="group" aria-label="Filter appointments by status">
          {sidebarFilterButtons.map((button) => (
            <button
              key={button.key}
              type="button"
              className={statusFilter === button.key ? 'active' : ''}
              aria-pressed={statusFilter === button.key}
              onClick={() => setStatusFilter(button.key)}
            >
              {button.label}{appointmentsLoading ? '' : ` (${button.count})`}
            </button>
          ))}
        </div>
        {appointmentsLoading && (
          <SkeletonRegion label="Loading appointments by status">
            <ListSkeleton rows={3} />
          </SkeletonRegion>
        )}
        {!appointmentsLoading && visibleSections.length === 0 && <p className="empty-list">{statusFilter === 'all' ? 'No appointments scheduled yet.' : 'No appointments match this filter.'}</p>}
        {visibleSections.map((section) => (
          <section key={section.status ?? 'other'} className="sidebar-status-section">
            <div className="sidebar-status-header">
              <span className={`status-badge ${section.status ? appointmentStatusBadge(section.status) : 'status-noshow'}`}>
                {section.status ? appointmentStatusText(section.status) : 'Other'}
              </span>
              <span className="sidebar-status-count">
                {section.items.length} {section.status ? appointmentStatusText(section.status).toLowerCase() : 'other'}
                {' '}{section.items.length === 1 ? 'appointment' : 'appointments'}
              </span>
            </div>
            <div className="sidebar-appointment-list">
              {section.items.map((appt) => (
                <button key={appt.code} type="button" className="sidebar-appointment-item" onClick={() => handleSidebarClick(appt)}>
                  <span className="person-inline">
                    <CustomerAvatar name={appt.customerName || 'Customer'} />
                    <div>
                      <strong>{appt.customerName || 'Customer'}</strong>
                      <small>{appt.appointmentDate} · {appt.startTime}</small>
                      <small>{appt.staffName || 'Staff'}</small>
                    </div>
                  </span>
                  <span>
                    <span className={`status-badge ${appointmentStatusBadge(appt.status)}`}>{appointmentStatusText(appt.status)}</span>
                    {isPastNonterminal(appt, todayKey) && <span className="past-review-tag">Past — needs review</span>}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </aside>
      <section className="panel calendar-panel">
        <div className="calendar-header-row">
          <button type="button" className="tiny-button" aria-label="Previous month" onClick={() => moveCalendarMonth(-1)}>‹</button>
          <strong>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
          <button type="button" className="tiny-button" aria-label="Next month" onClick={() => moveCalendarMonth(1)}>›</button>
        </div>
        <p className="calendar-month-summary" aria-live="polite">
          {appointmentsLoading ? (
            <Skeleton width="13rem" height={11} />
          ) : (
            <strong>{monthAppointments.length === 0
              ? 'No appointments this month'
              : `${monthAppointments.length} ${monthAppointments.length === 1 ? 'appointment' : 'appointments'} this month`}</strong>
          )}
        </p>
        {appointmentsLoading ? (
          <SkeletonRegion label="Loading the calendar">
            <CalendarSkeleton weeks={Math.ceil(calendarCells.length / 7)} />
          </SkeletonRegion>
        ) : (
        <div className="calendar-grid">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day} className="weekday-label">{day}</div>)}
          {calendarCells.map((day, index) => {
            if (!day) return <div key={`empty-${index}`} className="day-cell empty-day" />;
            const date = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayAppointments = appointments.filter((item) => item.appointmentDate === date);
            const cancelledCount = dayAppointments.filter((item) => item.status === 'CANCELLED').length;
            return (
              <button
                type="button"
                key={date}
                className={`day-cell${selectedDate === date ? ' active' : ''}${date === todayKey ? ' today' : ''}`}
                aria-pressed={selectedDate === date}
                aria-current={date === todayKey ? 'date' : undefined}
                aria-label={`${date}${date === todayKey ? ', today' : ''}${dayAppointments.length ? `, ${dayAppointments.length} ${dayAppointments.length === 1 ? 'appointment' : 'appointments'}` : ', no appointments'}`}
                onClick={() => setSelectedDate(date)}
              >
                <span>{day}{date === todayKey && <span className="today-dot" aria-hidden="true" />}</span>
                {dayAppointments.length > 0 && <small>{dayAppointments.length} {dayAppointments.length === 1 ? 'booking' : 'bookings'}</small>}
                {cancelledCount > 0 && <small className="calendar-cancelled">{cancelledCount} cancelled</small>}
              </button>
            );
          })}
        </div>
        )}
      </section>

      <section className="panel selected-day-panel">
          <div className="panel-header compact">
            <h3>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</h3>
            {!appointmentsLoading && <span>{selectedAppointments.length} {selectedAppointments.length === 1 ? 'appointment' : 'appointments'}</span>}
          </div>
          {appointmentsLoading && (
            <SkeletonRegion label="Loading the selected day's bookings">
              <ListSkeleton rows={3} />
            </SkeletonRegion>
          )}
          {!appointmentsLoading && selectedAppointments.map((appointment) => (
            <button type="button" key={appointment.code} className="selected-appointment" onClick={() => setSelectedAppointment(appointment)}>
              <span className="person-inline">
                <CustomerAvatar name={appointment.customerName || 'Customer'} />
                <span>
                  <strong>{appointment.customerName || 'Customer'} · {appointment.staffName || 'Staff'}</strong>
                  <small>{appointment.serviceNames} · {appointment.startTime}–{appointment.endTime} · {appointment.code}</small>
                  <small className="past-review-tag-wrap">{isPastNonterminal(appointment, todayKey) && <span className="past-review-tag">Past — needs review</span>}</small>
                </span>
              </span>
              <span className={`status-badge ${appointmentStatusBadge(appointment.status)}`}>{appointmentStatusText(appointment.status)}</span>
            </button>
          ))}
          {!appointmentsLoading && selectedAppointments.length === 0 && <p className="empty-list">No appointments scheduled for this date.</p>}
          {message && <p className="table-message" role="status">{message}</p>}
      </section>

      <section className="panel month-trend-panel">
        <div className="panel-header compact">
          <h3>Appointments through {month.toLocaleDateString('en-US', { month: 'long' })}</h3>
          <span>Daily, by status</span>
        </div>
        {appointmentsLoading ? (
          <SkeletonRegion label="Loading the month's appointments">
            <ChartSkeleton height={190} />
          </SkeletonRegion>
        ) : (
          <LineChart
            axis={monthAxis}
            series={monthStatusSeries}
            unit="appointments"
            metricName="Appointments"
            emptyMessage="No appointments are recorded in this month."
            height={190}
            area={false}
          />
        )}
        <DataOriginNote>Read from the {month.toLocaleDateString('en-US', { month: 'long' })} appointment records on this page.</DataOriginNote>
      </section>
      {selectedAppointment && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="appointment-detail-title" onClick={closeAppointmentDetail}>
          <section ref={appointmentDialogRef} className="modal-card appointment-detail-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><h3 id="appointment-detail-title">Appointment Details</h3><button type="button" className="close-button" aria-label="Close appointment details" onClick={() => setSelectedAppointment(null)}>×</button></div>
            <dl className="appointment-detail-list">
              <div><dt>Booking reference</dt><dd>{selectedAppointment.code}</dd></div>
              <div><dt>Customer</dt><dd><span className="person-inline"><CustomerAvatar name={selectedAppointment.customerName || 'Customer'} /><span>{selectedAppointment.customerName || 'Customer'}</span></span>{selectedAppointment.customerEmail ? ` · ${selectedAppointment.customerEmail}` : ''}</dd></div>
              {selectedAppointment.customerPhone && <div><dt>Phone</dt><dd>{selectedAppointment.customerPhone}</dd></div>}
              <div><dt>Service</dt><dd>{selectedAppointment.serviceNames}</dd></div>
              <div><dt>Staff</dt><dd>{selectedAppointment.staffName || 'Staff not assigned'}</dd></div>
              <div><dt>Date &amp; time</dt><dd>{new Date(`${selectedAppointment.appointmentDate}T12:00:00`).toLocaleDateString()} · {selectedAppointment.startTime}–{selectedAppointment.endTime}</dd></div>
              {selectedAppointment.totalAmount !== undefined && <div><dt>Total</dt><dd>₱{Number(selectedAppointment.totalAmount).toLocaleString()}</dd></div>}
              <div><dt>Status</dt><dd><span className={`status-badge ${appointmentStatusBadge(selectedAppointment.status)}`}>{appointmentStatusText(selectedAppointment.status)}</span>{isPastNonterminal(selectedAppointment, todayKey) && <span className="past-review-tag">Past — needs review</span>}</dd></div>
            </dl>
            {!token && <p className="form-hint">Sign in with an administrator account to update appointments.</p>}
            <div className="modal-actions appointment-detail-actions">
              {/* Cancelling applies to reserved and confirmed bookings alike —
                  the server lets a manager cancel either; the remaining actions
                  are confirmed-only. */}
              {(selectedAppointment.status === 'CONFIRMED' || selectedAppointment.status === 'RESERVED') && (
                <button type="button" className="reject-action" disabled={!token || !selectedAppointment.id} onClick={() => setConfirmation({ appointment: selectedAppointment, status: 'CANCELLED' })}>Cancel</button>
              )}
              {selectedAppointment.status === 'CONFIRMED' && (
                <>
                  {/* Service completion — the transition the review gate needs.
                      The server refuses it before the appointment's end time,
                      so the button mirrors that rule and explains itself. */}
                  <button
                    type="button"
                    className="secondary-action"
                    disabled={!token || !selectedAppointment.id || !canCompleteService(selectedAppointment)}
                    title={canCompleteService(selectedAppointment) ? 'Mark the delivered service as completed' : 'Available after the appointment ends'}
                    onClick={() => setConfirmation({ appointment: selectedAppointment, status: 'COMPLETED' })}
                  >
                    Mark completed
                  </button>
                  <button type="button" className="primary-action" disabled={!token || !selectedAppointment.id} onClick={() => handleComplete(selectedAppointment)}>Record payment</button>
                </>
              )}
              <button type="button" className="secondary-action" onClick={() => setSelectedAppointment(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
      {confirmation && (
        <ConfirmModal
          title="Cancel appointment?"
          message={`Cancel ${confirmation.appointment.code}? This will update the appointment across the calendar and payment views.`}
          confirmLabel="Cancel appointment"
          danger={true}
          onClose={() => setConfirmation(null)}
          onConfirm={() => changeAppointmentStatus(confirmation.appointment, confirmation.status)}
          onError={setMessage}
        />
      )}
    </div>
  );
}

function PaymentPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [activities, setActivities] = useState<Array<{ id: string; message: string; createdAt: string }>>([]);
  const [tab, setTab] = useState<'pending' | 'history' | 'settings'>('pending');
  const [search, setSearch] = useState('');
  const [loadError, setLoadError] = useState('');
  // Distinguishes 'still loading' from 'loaded with zero records': the ledger
  // must never flash an empty state while the first fetch is in flight.
  const [loading, setLoading] = useState(true);
  const loadSeqRef = useRef(0);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRow | null>(null);
  const [paymentConfirmation, setPaymentConfirmation] = useState<{ payment: PaymentRow; status: 'VERIFIED' | 'REJECTED' } | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [pickerOptions, setPickerOptions] = useState<RecordPaymentOption[] | null>(null);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const token = getAccessToken();
  const role = currentSession(token)?.role ?? null;
  const canReview = role === 'ADMIN' || role === 'MANAGER';
  const canRecord = canRecordPayment(role);
  const canSettings = canEditPaymentSettings(role);
  const location = useLocation();

  const loadPayments = useCallback(async (signal?: AbortSignal) => {
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const headers = authHeader(token);
    const seq = ++loadSeqRef.current;
    const [paymentResponse, activityResponse] = await Promise.all([
      apiFetch(`${baseUrl}/payments?page=1&limit=100`, { signal, headers }),
      apiFetch(`${baseUrl}/payments/activity`, { signal, headers }),
    ]);
    const paymentPayload = await paymentResponse.json().catch(() => null);
    if (!paymentResponse.ok) throw new Error(paymentPayload?.message ?? 'Payment records are not available from the configured backend.');
    const activityPayload = activityResponse.ok ? await activityResponse.json().catch(() => null) : null;
    // A stale response must never overwrite a newer one.
    if (seq !== loadSeqRef.current) return;
    setPayments(((paymentPayload?.data?.payments ?? []) as any[]).map(toPaymentRow));
    setActivities(activityPayload?.data?.activities ?? []);
    setLoadError('');
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    loadPayments(controller.signal).catch((cause) => {
      if (controller.signal.aborted) return;
      setLoading(false);
      setLoadError(cause instanceof Error ? cause.message : 'Unable to load payment records.');
    });
    return () => controller.abort();
  }, [loadPayments, token]);

  useEffect(() => {
    const state = location.state as { completeAppointmentId?: string; appointmentCode?: string } | null;
    if (state?.completeAppointmentId && payments.length > 0) {
      const payment = payments.find((p) => p.appointmentId === state.completeAppointmentId);
      if (payment) {
        setSelectedPayment(payment);
      }
    }
  }, [location.state, payments]);

  /**
   * Mark a fully paid appointment completed. The server owns the transition
   * rules (paid + past end time); this only sends the request and refreshes
   * the ledger with the confirmed result.
   */
  async function completeAppointment(payment: PaymentRow) {
    if (!token || !payment.appointmentId) {
      setNotice('Sign in with an administrator account to complete appointments.');
      return;
    }
    setCompleting(true);
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/appointments/${payment.appointmentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader(token) },
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? 'Unable to complete the appointment.');
      await loadPayments();
      setSelectedPayment(null);
      setNotice(`Appointment ${payment.appointmentCode} marked completed.`);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Unable to complete the appointment.');
    } finally {
      setCompleting(false);
    }
  }

  async function updatePaymentStatus(payment: PaymentRow, status: 'VERIFIED' | 'REJECTED') {
    if (!token) {
      setNotice('Sign in with an administrator account to verify payments.');
      return;
    }
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const response = await apiFetch(`${baseUrl}/payments/${payment.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeader(token) },
      body: JSON.stringify({ status }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.message ?? 'Unable to update payment status.');
    setPayments((current) => current.map((item) => (item.id === payment.id ? toPaymentRow(payload?.data?.payment) : item)));
    const activityResponse = await apiFetch(`${baseUrl}/payments/activity`, { headers: authHeader(token) });
    if (activityResponse.ok) {
      const activityPayload = await activityResponse.json().catch(() => null);
      setActivities(activityPayload?.data?.activities ?? []);
    }
    setPaymentConfirmation(null);
    setNotice(`Payment ${payment.appointmentCode} ${status === 'VERIFIED' ? 'verified' : 'rejected'}.`);
  }

  /**
   * Open the counter payment form.
   *
   * The picker is filled from the appointment list so money can be recorded
   * for a booking that has no payment yet. The outstanding figure is shown
   * only where the server has reported one; the API re-checks every amount.
   */
  async function openRecordModal() {
    setRecordOpen(true);
    if (pickerOptions !== null) return;
    setPickerLoading(true);
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/appointments?page=1&limit=100`, { headers: authHeader(token) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? 'Appointments are not available.');
      const rows = ((payload?.data?.appointments ?? []) as any[]).map(toAppointmentRow);
      setPickerOptions(rows.map((row) => {
        const known = payments.find((payment) => payment.appointmentId === String(row.id));
        return {
          appointmentId: String(row.id ?? ''),
          appointmentCode: row.code,
          label: `${row.customerName ?? 'Customer'} · ${row.serviceNames}`,
          detail: `${formatRequestDate(row.appointmentDate)} · ${row.startTime}–${row.endTime}`,
          outstanding: known ? known.outstanding : null,
          total: row.totalAmount ?? null,
        };
      }));
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Appointments are not available.');
      setRecordOpen(false);
    } finally {
      setPickerLoading(false);
    }
  }

  const pendingPayments = payments.filter((payment) => payment.status === 'UNVERIFIED' || payment.status === 'PENDING');
  const historyPayments = payments.filter((payment) => payment.status !== 'UNVERIFIED');
  const paymentToday = new Date();
  const todayKey = `${paymentToday.getFullYear()}-${String(paymentToday.getMonth() + 1).padStart(2, '0')}-${String(paymentToday.getDate()).padStart(2, '0')}`;
  const confirmedToday = payments.filter((payment) => payment.status === 'VERIFIED' && String(payment.verifiedAt ?? '').slice(0, 10) === todayKey);
  const displayedPayments = (tab === 'pending' ? pendingPayments : historyPayments).filter((payment) =>
    `${payment.appointmentCode} ${payment.customerName} ${payment.customerEmail} ${payment.serviceName} ${payment.referenceNo ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );
  const confirmedRevenue = payments.filter((payment) => payment.status === 'VERIFIED').reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0);
  const initialLoading = loading && payments.length === 0;

  return (
    <div className="payment-layout">
      <section className="payment-content">
        <div className="payment-stats">
          <div className="payment-stat warning"><span>Needs action</span><strong>{initialLoading ? '…' : pendingPayments.length}</strong><small>Pending payments</small></div>
          <div className="payment-stat success"><span>Settled</span><strong>{initialLoading ? '…' : confirmedToday.length}</strong><small>Confirmed today</small></div>
          <div className="payment-stat neutral"><span>Review</span><strong>{initialLoading ? '…' : payments.filter((payment) => payment.status === 'REJECTED').length}</strong><small>Rejected</small></div>
          <div className="payment-stat revenue"><span>Revenue</span><strong>{initialLoading ? '…' : `₱${confirmedRevenue.toLocaleString()}`}</strong><small>Revenue confirmed</small></div>
        </div>

        <section className="panel payment-table-panel">
          <div className="payment-tabs">
            <div className="tab-group">
              <button type="button" className={tab === 'pending' ? 'active' : ''} onClick={() => setTab('pending')}>Pending Queue <span>{initialLoading ? '' : pendingPayments.length}</span></button>
              <button type="button" className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Payment History</button>
              {canSettings && <button type="button" className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>Payment Settings</button>}
            </div>
            <div className="payment-tools">
              <input aria-label="Search payments" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by reference or customer..." className="search-input" />
              {canRecord && <button type="button" className="primary-action" onClick={() => void openRecordModal()}>Record payment</button>}
            </div>
          </div>
          {notice && <p className="table-message" role="status">{notice}</p>}
          {tab === 'settings' ? (
            <PaymentSettingsPanel />
          ) : initialLoading ? (
            <SkeletonRegion label="Loading payment records">
              <TableSkeleton rows={5} columns={6} />
            </SkeletonRegion>
          ) : loadError ? (
            <div className="payment-unavailable">
              <strong>Payments could not be loaded</strong>
              <p>{loadError}</p>
              <button type="button" className="secondary-action" onClick={() => { setLoading(true); void loadPayments().catch((cause) => { setLoading(false); setLoadError(cause instanceof Error ? cause.message : 'Unable to load payment records.'); }); }}>Try again</button>
            </div>
          ) : payments.length === 0 ? (
            <div className="payment-unavailable">
              <strong>No payments recorded yet</strong>
              <p>Payments submitted online or recorded at the counter will appear here.</p>
            </div>
          ) : (
            <div className="payment-table-scroll">
              <table role="table" className="responsive-table">
                <thead role="rowgroup"><tr><th role="columnheader" scope="col">Reference / Customer</th><th role="columnheader" scope="col">Service</th><th role="columnheader" scope="col">Amount</th><th role="columnheader" scope="col">Channel</th><th role="columnheader" scope="col">Booking</th><th role="columnheader" scope="col">Payment</th><th role="columnheader" scope="col">Action</th></tr></thead>
                <tbody role="rowgroup">
                  {displayedPayments.map((payment) => (
                    <tr role="row" key={payment.id}>
                      <td role="cell" data-label="Reference / Customer" data-primary><div className="payment-customer"><CustomerAvatar name={payment.customerName} /><div><strong>{payment.customerName}</strong><small>{payment.appointmentCode} · {payment.customerEmail}</small></div></div></td>
                      <td role="cell" data-label="Service">{payment.serviceName}</td>
                      <td role="cell" data-label="Amount"><strong>₱{Number(payment.amount).toLocaleString()}</strong><small className="payment-method">{methodLabel(payment.paymentMethod)}</small></td>
                      <td role="cell" data-label="Channel"><span className={`status-badge ${channelBadge(payment.channel)}`}>{channelLabel(payment.channel)}</span></td>
                      <td role="cell" data-label="Booking"><span className={`status-badge ${appointmentStatusBadge(String(payment.bookingStatus ?? 'RESERVED'))}`}>{appointmentStatusText(String(payment.bookingStatus ?? 'RESERVED'))}</span></td>
                      <td role="cell" data-label="Payment"><span className={`status-badge ${paymentStatusBadge(payment.status)}`}>{paymentStatusLabel(payment.status)}</span></td>
                      <td className="cell-actions" role="cell" data-label="Action"><button type="button" className="payment-action" onClick={() => setSelectedPayment(payment)}>Details</button></td>
                    </tr>
                  ))}
                  {displayedPayments.length === 0 && <tr role="row"><td colSpan={7} className="cell-empty" role="cell" data-empty>No payments match this view.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {tab !== 'settings' && (
          <section className="panel payment-activity">
            <div className="panel-header compact"><h3>Payment Activity Log</h3><span>Verification history</span></div>
            {activities.length ? (
              <ul className="payment-activity-list">
                {activities.slice(0, 6).map((activity) => (
                  <li key={activity.id}><strong>{activity.message}</strong><small>{new Date(activity.createdAt).toLocaleString()}</small></li>
                ))}
              </ul>
            ) : <p className="empty-list">Payment activity will appear here when payments are verified or rejected.</p>}
          </section>
        )}
      </section>

      {selectedPayment && (
        <PaymentDetailModal
          payment={selectedPayment}
          payments={payments}
          canReview={canReview}
          onComplete={() => completeAppointment(selectedPayment)}
          completing={completing}
          onClose={() => setSelectedPayment(null)}
          onVerify={() => {
            setPaymentConfirmation({ payment: selectedPayment, status: 'VERIFIED' });
            setSelectedPayment(null);
          }}
          onReject={() => {
            setPaymentConfirmation({ payment: selectedPayment, status: 'REJECTED' });
            setSelectedPayment(null);
          }}
        />
      )}
      {paymentConfirmation && (
        <ConfirmModal
          title={paymentConfirmation.status === 'VERIFIED' ? 'Confirm payment?' : 'Reject payment?'}
          message={paymentConfirmation.status === 'VERIFIED'
            ? `Record ₱${Number(paymentConfirmation.payment.amount).toLocaleString()} as verified for ${paymentConfirmation.payment.appointmentCode}? The appointment balance is updated by the server.`
            : `Reject the ₱${Number(paymentConfirmation.payment.amount).toLocaleString()} payment for ${paymentConfirmation.payment.appointmentCode}? The transaction stays on record as rejected.`}
          confirmLabel={paymentConfirmation.status === 'VERIFIED' ? 'Confirm payment' : 'Reject payment'}
          danger={paymentConfirmation.status === 'REJECTED'}
          onClose={() => setPaymentConfirmation(null)}
          onConfirm={() => updatePaymentStatus(paymentConfirmation.payment, paymentConfirmation.status)}
          onError={setNotice}
        />
      )}
      {recordOpen && (
        <RecordPaymentModal
          options={pickerOptions ?? []}
          loadingOptions={pickerLoading}
          onClose={() => setRecordOpen(false)}
          onRecorded={(payment) => {
            setRecordOpen(false);
            setNotice(`Payment recorded for ${payment.appointmentCode}.`);
            void loadPayments().catch(() => undefined);
          }}
        />
      )}
    </div>
  );
}

function PaymentVerificationPage() {
  const { paymentId = '' } = useParams();
  const navigate = useNavigate();
  const token = getAccessToken();
  const [payment, setPayment] = useState<any | null>(null);
  // Appointment code for the manual validate step (APT- + typed part).
  const [typedAppointmentCode, setTypedAppointmentCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [status, setStatus] = useState<'VERIFIED' | 'REJECTED' | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!paymentId) return;
    async function loadPayment() {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
      const response = await apiFetch(`${baseUrl}/payments?page=1&limit=100`, { headers });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to load payment details.');
      const match = (payload?.data?.payments ?? []).find((item: any) => String(item.id) === paymentId);
      if (!match) throw new Error('Payment record not found.');
      setPayment(match);
    }

    loadPayment().catch((cause) => {
      setNotice(cause instanceof Error ? cause.message : 'Unable to load payment details.');
    });
  }, [paymentId, token]);

  async function updatePaymentStatus(nextStatus: 'VERIFIED' | 'REJECTED') {
    if (!payment) return;
    if (!token) {
      setNotice('Sign in with an administrator account to verify payments.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/payments/${payment.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to update payment status.');
      setNotice(nextStatus === 'VERIFIED' ? 'Payment verified.' : 'Payment rejected.');
      setStatus(null);
      setTimeout(() => navigate('/payments', { state: { message: nextStatus === 'VERIFIED' ? 'Payment verified.' : 'Payment rejected.' } }), 150);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Unable to update payment status.');
    } finally {
      setBusy(false);
    }
  }

  function validatePaymentCode() {
    if (!payment) return;
    // The field carries the full appointment code (APT- + the typed part).
    const typed = typedAppointmentCode.trim().toUpperCase();
    if (!typed.startsWith('APT-') || typed.length <= 4) {
      setCodeError('Enter the appointment code shown on the booking.');
      return;
    }
    if (!codesMatch(typed, String(payment.appointmentCode ?? ''))) {
      setCodeError('That code does not match this appointment. Check the booking reference and try again.');
      return;
    }
    setCodeError('');
    setStatus('VERIFIED');
  }

  if (!payment) {
    return (
      <section className="panel payment-verify-page">
        <div className="panel-header compact"><h3>Payment verification</h3></div>
        {notice ? <p className="form-error" role="alert">{notice}</p> : <p className="empty-list">Loading payment details…</p>}
      </section>
    );
  }

  return (
    <section className="panel payment-verify-page">
      <div className="panel-header compact">
        <div><h3>Verify payment</h3><p>Review the booking details and validate the reference code before recording the result.</p></div>
        <button type="button" className="secondary-action" onClick={() => navigate('/payments')}>Back to payments</button>
      </div>
      <div className="payment-verify-grid">
        <dl className="payment-details">
          <div><dt>Reference</dt><dd>{payment.appointmentCode}</dd></div>
          <div><dt>Customer</dt><dd><span className="person-inline"><CustomerAvatar name={payment.customerName} /><span>{payment.customerName}</span></span></dd></div>
          <div><dt>Service</dt><dd>{payment.serviceName}</dd></div>
          <div><dt>Amount</dt><dd>₱{Number(payment.amount).toLocaleString()}</dd></div>
          <div><dt>Method</dt><dd>{payment.paymentMethod}</dd></div>
          <div><dt>Status</dt><dd>{payment.status === 'VERIFIED' ? 'Verified' : payment.status === 'REJECTED' ? 'Rejected' : 'Pending verification'}</dd></div>
        </dl>
        <div className="payment-verify-form">
          <div className="payment-code-field">
            <AppointmentCodeInput
              label="APPOINTMENT CODE"
              value={typedAppointmentCode}
              onChange={(next) => { setTypedAppointmentCode(next); setCodeError(''); }}
              describedBy={codeError ? 'payment-code-error' : undefined}
            />
          </div>
          {codeError && <p id="payment-code-error" className="form-error" role="alert">{codeError}</p>}
          {notice && <p className="table-message" role="status">{notice}</p>}
          <div className="modal-actions">
            <button type="button" className="reject-action" disabled={!token || busy} onClick={() => updatePaymentStatus('REJECTED')}>Reject</button>
            <button type="button" className="primary-action" disabled={!token || busy} onClick={validatePaymentCode}>Validate code</button>
          </div>
          {status === 'VERIFIED' && (
            <div className="verify-confirmation-box">
              <p>The code matches this booking. Record this payment as verified?</p>
              <button type="button" className="approve-action" disabled={busy} onClick={() => updatePaymentStatus('VERIFIED')}>Confirm payment</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function AccountCreationModal({ onClose }: { onClose: () => void }) {
  const [selectedRole, setSelectedRole] = useState<'Manager' | 'Staff'>('Manager');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; title: string; message: string } | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<StaffCredentials | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [schedule, setSchedule] = useState(normalizeWeeklySchedule());
  const [scheduleError, setScheduleError] = useState('');
  const [copied, setCopied] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [coveredRoles, setCoveredRoles] = useState<string[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [showOnTeam, setShowOnTeam] = useState(false);
  const [specialtyError, setSpecialtyError] = useState('');
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const photoRef = useRef<ImageUploadHandle | null>(null);
  const dialogRef = useDialogBehavior<HTMLFormElement>(onClose);

  // The specialties offered are the service categories, so a staff member is
  // marked against the catalogue the studio actually sells.
  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    const controller = new AbortController();
    apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/services/categories`, {
      signal: controller.signal,
      headers: { ...authHeader(token) },
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok) return;
        const rows = (payload?.data?.categories ?? []) as Array<{ id: string; name: string; isActive?: boolean }>;
        setCategories(rows.filter((category) => category.isActive !== false).map((category) => ({ id: String(category.id), name: String(category.name) })));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  function validatePasswordStrength(value: string): boolean {
    return isValidPassword(value);
  }

  /**
   * Check the fields of this form.
   *
   * Each field is checked by its own rule: a name is a name, an address is
   * an address and a password is a password. The value is checked whole, so
   * a pasted value is caught as well as a typed one, and the message for
   * each field is returned with it.
   */
  function collectFieldErrors(form: FormData): Record<string, string> {
    const errors: Record<string, string> = {};
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    if (!firstName) errors.firstName = 'Enter a first name.';
    else if (!isValidPersonName(firstName)) errors.firstName = personNameMessage(firstName);
    if (!lastName) errors.lastName = 'Enter a last name.';
    else if (!isValidPersonName(lastName)) errors.lastName = personNameMessage(lastName);
    // A new account is given a Gmail address.
    const emailError = accountEmailError(email);
    if (emailError) errors.email = emailError;
    if (!password) errors.password = 'Enter a temporary password.';
    else if (!isValidPassword(password)) errors.password = PASSWORD_MESSAGE;
    if (!confirmPassword) errors.confirmPassword = 'Repeat the temporary password.';
    else if (!passwordsMatch(password, confirmPassword)) errors.confirmPassword = PASSWORD_MATCH_MESSAGE;
    const phone = String(form.get('phone') ?? '').trim();
    if (phone && !isValidPhilippineMobile(phone)) errors.phone = PHONE_MESSAGE;
    const position = String(form.get('position') ?? '').trim();
    if (position.length > 100) errors.position = 'Keep the position under 100 characters.';
    const bio = String(form.get('bio') ?? '').trim();
    if (bio.length > 1000) errors.bio = 'Keep the bio under 1000 characters.';
    return errors;
  }

  /** Re-check one field, once the reader has left it. */
  function recheckField(field: string, form: HTMLFormElement | null) {
    if (!form) return;
    if (!Object.prototype.hasOwnProperty.call(fieldErrors, field)) return;
    const errors = collectFieldErrors(new FormData(form));
    setFieldErrors((current) => {
      const next = { ...current };
      if (errors[field]) next[field] = errors[field];
      else delete next[field];
      return next;
    });
  }

  /** Show the message for the first field that is not acceptable. */
  function focusFirstError(errors: Record<string, string>) {
    const order = ['firstName', 'lastName', 'email', 'password', 'confirmPassword', 'phone', 'position', 'bio'];
    for (const field of order) {
      if (!errors[field]) continue;
      dialogRef.current?.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
      return;
    }
  }

  function generatePassword() {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const special = '!@#$%^&*';
    const all = upper + lower + digits + special;
    const chars = [
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      digits[Math.floor(Math.random() * digits.length)],
      special[Math.floor(Math.random() * special.length)],
    ];
    for (let i = 0; i < 8; i++) {
      chars.push(all[Math.floor(Math.random() * all.length)]);
    }
    const shuffled = chars.sort(() => Math.random() - 0.5).join('');
    setPassword(shuffled);
    setConfirmPassword(shuffled);
  }

  function copyPassword() {
    navigator.clipboard.writeText(password).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function validateSchedule(): boolean {
    for (const day of schedule) {
      if (day.enabled) {
        if (!day.startTime || !day.endTime || !isValidTimeRange(day.startTime, day.endTime)) {
          setScheduleError(`${weekDayLabels[day.dayOfWeek - 1]}: Set valid start and end times (start must be before end).`);
          return false;
        }
      }
    }
    setScheduleError('');
    return true;
  }

  function updateScheduleDay(dayOfWeek: number, field: 'enabled' | 'startTime' | 'endTime', value: boolean | string) {
    setSchedule((current) => current.map((day) => day.dayOfWeek === dayOfWeek ? { ...day, [field]: value } : day));
  }

  async function createAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const errors = collectFieldErrors(form);
    setFieldErrors(errors);
    // Showing a profile on the team page needs at least one specialty, so the
    // page never lists someone with nothing they are known for.
    const specialtyMessage = showOnTeam && specialties.length === 0
      ? 'Select at least one specialty when the profile is shown on the team page.'
      : '';
    setSpecialtyError(specialtyMessage);
    if (Object.keys(errors).length > 0 || specialtyMessage) {
      // The form stays open and keeps what was typed, so the reader can
      // put right the one field that is wrong.
      focusFirstError(errors);
      return;
    }
    const token = getAccessToken();
    if (!token) {
      setResult({ success: false, title: 'Account not created', message: 'Sign in as an administrator before creating accounts.' });
      return;
    }
    if (!validatePasswordStrength(password)) {
      setResult({ success: false, title: 'Account not created', message: 'Use a strong temporary password with at least 8 characters, including upper/lowercase, a number, and a special character.' });
      return;
    }
    if (password !== confirmPassword) {
      setResult({ success: false, title: 'Account not created', message: 'The temporary password and confirmation do not match.' });
      return;
    }
    if (!validateSchedule()) return;
    setSubmitting(true);
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    const position = String(form.get('position') ?? '').trim();
    const bio = String(form.get('bio') ?? '').trim();
    try {
      const response = await apiFetch(`${baseUrl}/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader(token) },
        body: JSON.stringify({
          email: String(form.get('email') ?? '').trim(),
          password,
          // The API refuses the ADMIN role, and this form never offers it.
          role: selectedRole === 'Manager' ? 'MANAGER' : 'STAFF',
          firstName,
          lastName,
          phone: phone || undefined,
          position: position || undefined,
          bio: bio || undefined,
          coveredRoles,
          showOnTeam,
          specialties,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? 'The account could not be created.');
      const account = payload?.data?.account ?? {};
      const staffId = payload?.data?.staff?.id ? String(payload.data.staff.id) : '';
      let caveats = '';

      // The photo belongs to the staff profile, so it is uploaded only once
      // the account has been created and its staff row exists.
      if (photoRef.current?.hasPendingFile()) {
        if (!staffId) {
          caveats = ' The photo was not uploaded because this account has no staff profile.';
        } else {
          try {
            await photoRef.current.upload(`${baseUrl}/staff/${staffId}/photo`);
          } catch (cause) {
            caveats = ` The account was created, but the photo was not uploaded: ${cause instanceof Error ? cause.message : 'the upload failed.'}`;
          }
        }
      }

      // The weekly schedule is set the same way the staff editor sets it.
      if (staffId && schedule.some((day) => day.enabled)) {
        try {
          await apiFetch(`${baseUrl}/schedules/staff/${staffId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeader(token) },
            body: JSON.stringify({
              schedule: schedule
                .filter((day) => day.enabled)
                .map((day) => ({ dayOfWeek: day.dayOfWeek, startTime: day.startTime, endTime: day.endTime, isActive: true })),
            }),
          });
        } catch {
          // A schedule that could not be saved is set in the staff editor.
          caveats += ' The weekly schedule could not be saved; set it in the staff editor.';
        }
      }

      const credentials: StaffCredentials = {
        accountId: String(account.id ?? ''),
        email: String(account.email ?? form.get('email') ?? ''),
        name: `${firstName} ${lastName}`.trim(),
        password,
      };
      setSubmitting(false);
      showToast('success', 'Staff member created successfully.');
      if (caveats) {
        setResult({ success: true, title: 'Account created', message: `${credentials.name} can now sign in.${caveats}` });
      }
      setCreatedCredentials(credentials);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'The account could not be created.';
      showToast('error', message);
      setResult({ success: false, title: 'Account not created', message });
      setSubmitting(false);
    }
  }

  if (result) {
    return <ResultModal success={result.success} title={result.title} message={result.message} onClose={() => {
      if (result.success && !createdCredentials) window.location.reload();
      else setResult(null);
    }} />;
  }

  if (createdCredentials) {
    return (
      <StaffCredentialsPanel
        credentials={createdCredentials}
        onClose={() => { setCreatedCredentials(null); window.location.reload(); }}
      />
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="account-creation-title">
      <form ref={dialogRef} className="modal-card account-creation-modal" onSubmit={createAccount} onClick={(event) => event.stopPropagation()} noValidate>
        <div className="modal-header">
          <h3 id="account-creation-title">Create Staff / Manager Account</h3>
          <button type="button" className="close-button" aria-label="Close account modal" onClick={onClose}>×</button>
        </div>
        <div className="modal-subtitle">Enter the account details, choose a role, and set the profile and weekly schedule.</div>

        <div className="form-section">
          <h4 className="form-section-title">Account details</h4>
          <div className="form-grid">
            <label className="field-label" htmlFor="account-first-name">FIRST NAME
              <input id="account-first-name" name="firstName" className="modal-input" required maxLength={100}
                autoComplete="given-name"
                onBlur={(event) => recheckField('firstName', event.currentTarget.form)}
                {...invalidField('account-first-name-error', fieldErrors.firstName)} />
              <FieldError id="account-first-name-error" message={fieldErrors.firstName} />
            </label>
            <label className="field-label" htmlFor="account-last-name">LAST NAME
              <input id="account-last-name" name="lastName" className="modal-input" required maxLength={100}
                autoComplete="family-name"
                onBlur={(event) => recheckField('lastName', event.currentTarget.form)}
                {...invalidField('account-last-name-error', fieldErrors.lastName)} />
              <FieldError id="account-last-name-error" message={fieldErrors.lastName} />
            </label>
          </div>

          <label className="field-label" htmlFor="account-email">EMAIL ADDRESS
            <input id="account-email" name="email" className="modal-input" type="email" required
              autoComplete="email" inputMode="email"
              onBlur={(event) => recheckField('email', event.currentTarget.form)}
              {...invalidField('account-email-error', fieldErrors.email)} />
            <FieldError id="account-email-error" message={fieldErrors.email} />
          </label>
        </div>

        <div className="form-section">
          <h4 className="form-section-title">Profile</h4>
          <ImageUploadField ref={photoRef} label="STAFF PHOTO" idPrefix="account-photo" />
          <div className="form-grid">
            <label className="field-label" htmlFor="account-phone">PHONE
              <input id="account-phone" name="phone" className="modal-input" type="tel" maxLength={30}
                inputMode="tel" autoComplete="tel"
                onBlur={(event) => recheckField('phone', event.currentTarget.form)}
                {...invalidField('account-phone-error', fieldErrors.phone)} />
              <FieldError id="account-phone-error" message={fieldErrors.phone} />
            </label>
            <label className="field-label" htmlFor="account-position">POSITION
              <input id="account-position" name="position" className="modal-input" maxLength={100}
                placeholder="e.g. Senior Stylist"
                onBlur={(event) => recheckField('position', event.currentTarget.form)}
                {...invalidField('account-position-error', fieldErrors.position)} />
              <FieldError id="account-position-error" message={fieldErrors.position} />
            </label>
          </div>
          <label className="field-label" htmlFor="account-bio">BIO
            <textarea id="account-bio" name="bio" className="modal-input" rows={3} maxLength={1000}
              placeholder="A short introduction shown on the team page."
              onBlur={(event) => recheckField('bio', event.currentTarget.form)}
              {...invalidField('account-bio-error', fieldErrors.bio)} />
            <FieldError id="account-bio-error" message={fieldErrors.bio} />
          </label>
          <TagMultiSelect
            label="COVERED ROLES"
            hint="Roles this staff member can step into. Pick from the list or add your own."
            options={COVERED_ROLE_VOCABULARY}
            value={coveredRoles}
            onChange={setCoveredRoles}
          />
          <CheckboxMultiSelect
            label="SPECIALTIES"
            options={categories}
            value={specialties}
            onChange={(next) => { setSpecialties(next); if (next.length > 0) setSpecialtyError(''); }}
            errorId="account-specialties-error"
            errorMessage={specialtyError}
          />
          <ToggleSwitch
            label="Show on team page"
            hint="List this staff member on the public team page."
            checked={showOnTeam}
            onChange={(next) => {
              setShowOnTeam(next);
              if (!next) setSpecialtyError('');
            }}
          />
        </div>

        <div className="form-section">
          <h4 className="form-section-title">Credentials</h4>
          <div className="password-field-grid">
          <div>
          <label className="field-label" htmlFor="account-temp-password">TEMPORARY PASSWORD</label>
          <div className="password-input-group">
            <input id="account-temp-password" className="modal-input" type={showPassword ? 'text' : 'password'} value={password}
              onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => { const next = { ...current }; delete next.password; return next; }); }}
              onBlur={(event) => recheckField('password', event.currentTarget.form)}
              minLength={8} required autoComplete="new-password"
              {...invalidField('account-temp-password-error', fieldErrors.password)} />
            <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} title={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? (
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/></svg>
              )}
            </button>
          </div>
          </div>
          <div>
          <label className="field-label" htmlFor="account-temp-password-confirm">CONFIRM PASSWORD</label>
          <div className="password-input-group">
            <input id="account-temp-password-confirm" className="modal-input" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword}
              onChange={(event) => { setConfirmPassword(event.target.value); setFieldErrors((current) => { const next = { ...current }; delete next.confirmPassword; return next; }); }}
              onBlur={(event) => recheckField('confirmPassword', event.currentTarget.form)}
              minLength={8} required autoComplete="new-password"
              {...invalidField('account-temp-password-confirm-error', fieldErrors.confirmPassword)} />
          <button type="button" className="password-toggle" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} aria-pressed={showConfirmPassword} title={showConfirmPassword ? 'Hide password' : 'Show password'}>
            {showConfirmPassword ? (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/></svg>
            )}
          </button>
        </div>
          <FieldError id="account-temp-password-error" message={fieldErrors.password} />
          </div>
          <FieldError id="account-temp-password-confirm-error" message={fieldErrors.confirmPassword} />
          </div>
          <div className="password-helper-row">
            <p className="form-hint">Use at least 8 characters with upper/lowercase, a number, and a special character.</p>
            <div className="password-helper-actions">
              <button type="button" className="password-toggle standalone" onClick={copyPassword} aria-label={copied ? 'Password copied' : 'Copy password'} title="Copy password">
                {copied ? (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 6 9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2"/></svg>
                )}
                <span>Copy</span>
              </button>
              <button type="button" className="generate-password-button" onClick={generatePassword} title="Generate a secure password">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Generate Password
              </button>
            </div>
          </div>
        </div>

        <div className="form-section">
          <h4 className="form-section-title">Access and schedule</h4>
          <span className="field-label">ASSIGN ROLE (HIERARCHY)</span>
          <div className="role-grid">
            <button type="button" className={`role-option${selectedRole === 'Manager' ? ' active' : ''}`} onClick={() => setSelectedRole('Manager')} aria-pressed={selectedRole === 'Manager'}>
              <strong>Manager</strong>
              <span>Can manage services &amp; bookings</span>
            </button>
            <button type="button" className={`role-option${selectedRole === 'Staff' ? ' active' : ''}`} onClick={() => setSelectedRole('Staff')} aria-pressed={selectedRole === 'Staff'}>
              <strong>Staff</strong>
              <span>Assigned to service schedules</span>
            </button>
          </div>

          <div className="staff-schedule-section">
          <span className="field-label">STAFF SCHEDULE (WEEKLY)</span>
          <div className="schedule-grid">
            {schedule.map((day) => (
              <div key={day.dayOfWeek} className={`schedule-day${day.enabled ? ' enabled' : ''}`}>
                <label className="schedule-day-header">
                  <input type="checkbox" checked={day.enabled} onChange={(e) => updateScheduleDay(day.dayOfWeek, 'enabled', e.target.checked)} />
                  <span>{weekDayLabels[day.dayOfWeek - 1]}</span>
                </label>
                {day.enabled && (
                  <div className="schedule-day-times">
                    <input type="time" className="modal-input" value={day.startTime} onChange={(e) => updateScheduleDay(day.dayOfWeek, 'startTime', e.target.value)} aria-label={`${weekDayLabels[day.dayOfWeek - 1]} start time`} />
                    <span>–</span>
                    <input type="time" className="modal-input" value={day.endTime} onChange={(e) => updateScheduleDay(day.dayOfWeek, 'endTime', e.target.value)} aria-label={`${weekDayLabels[day.dayOfWeek - 1]} end time`} />
                  </div>
                )}
              </div>
            ))}
          </div>
          {scheduleError && <p className="form-error" role="alert">{scheduleError}</p>}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="secondary-action" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-action" disabled={submitting}>{submitting ? 'Creating…' : 'Create Account'}</button>
        </div>
      </form>
    </div>
  );
}


function LoginPage({ onLogin, sessionExpired = false }: { onLogin: (role: AccountRole | null) => void; sessionExpired?: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  /**
   * Check the sign-in form.
   *
   * The address is checked for shape only. Whether it exists is the
   * server's business, and no domain is required here: the demo accounts
   * and the seeded staff accounts do not all share one domain.
   */
  function collectFieldErrors(): Record<string, string> {
    const errors: Record<string, string> = {};
    const address = email.trim();
    if (!address) errors.email = 'Enter your email address.';
    else if (!isValidEmail(address)) errors.email = EMAIL_MESSAGE;
    if (!password) errors.password = 'Enter your password.';
    return errors;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Guards duplicate submissions even before React re-renders.
    if (submittingRef.current || submitting) return;
    const errors = collectFieldErrors();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      const order = ['email', 'password'];
      for (const field of order) {
        if (!errors[field]) continue;
        event.currentTarget.querySelector<HTMLElement>(`#login-${field}`)?.focus();
        break;
      }
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError('');

    try {
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
      const response = await apiFetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        // Cookie mode: the refresh token comes back as an httpOnly cookie and
        // never appears in the response body or in web storage.
        headers: { 'Content-Type': 'application/json', 'X-Auth-Mode': 'cookie' },
        body: JSON.stringify({ email: email.trim(), password, ...(rememberMe ? { rememberMe: true } : {}) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? 'Unable to sign in. Check your credentials and API connection.');
      storeAccessTokens(payload.data.accessToken);
      // The role decides which area the session opens. It is read from the
      // sign-in response and used for navigation only; the API remains the
      // authority on what the session may do.
      const session = readLoginSession(payload);
      if (session) storeAccountSession(session);
      onLogin(session?.role ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in.');
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <main className="login-form-panel">
        <div className="login-pane">
          <div className="login-brand-head">
            <span className="login-monogram" aria-hidden="true"><img src="/images/Logo.jpg" alt="" /></span>
            <div className="login-wordmark-block">
              <p className="login-wordmark">ROYALTY</p>
              <p className="login-brand-studio">Hair &amp; Nails Studio</p>
            </div>
          </div>

          <header className="login-pane-header">
            <p className="login-overline">Studio Access</p>
            <h1 className="login-title">Welcome back.</h1>
            <p className="login-lede">Sign in to manage appointments, services, staff schedules and payments for the studio.</p>
          </header>

          <form onSubmit={handleSubmit} className="login-form" noValidate>
            <div className="login-field">
              <label className="login-field-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                className="login-input"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); setFieldErrors((current) => { const next = { ...current }; delete next.email; return next; }); }}
                autoComplete="username"
                placeholder="you@royalty.studio"
                required
                {...invalidField('login-email-error', fieldErrors.email)}
              />
              <FieldError id="login-email-error" message={fieldErrors.email} />
            </div>
            <div className="login-field">
              <label className="login-field-label" htmlFor="login-password">Password</label>
              <div className="login-password-group">
                <input
                  id="login-password"
                  className="login-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); setFieldErrors((current) => { const next = { ...current }; delete next.password; return next; }); }}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  {...invalidField('login-password-error', fieldErrors.password)}
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/></svg>
                  )}
                </button>
              </div>
              <FieldError id="login-password-error" message={fieldErrors.password} />
            </div>
            <label className="login-remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              Keep me logged in
            </label>
            {sessionExpired && (
              <p className="login-session-expired" role="status">
                Your session has expired. Please sign in again.
              </p>
            )}
            {error && (
              <p className="login-error" role="alert">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5"/><path d="M12 8v4M12 16h.01" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg>
                {error}
                <span className="sr-only">Sign-in error.</span>
              </p>
            )}
            <button type="submit" className="login-submit" disabled={submitting}
              aria-busy={submitting}>
              <span className="submit-text">{submitting ? 'Signing in…' : 'Sign In'}</span>
              <span className="submit-spinner" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="31.4 31.4"/></svg>
              </span>
            </button>
          </form>
          <footer className="login-footer">
            <p>Royalty Hair &amp; Nails Studio</p>
          </footer>
        </div>
      </main>

      <BrandShowcase />
    </div>
  );
}

export default App;
