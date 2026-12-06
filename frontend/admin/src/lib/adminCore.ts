import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, authHeader, clearAccessTokens, generateTemporaryPassword, getAccessToken, logoutRequest, storeAccessTokens, tryRefreshAccessToken } from '../api';
import ToastRegion from '../components/ToastRegion';
import { showToast } from '../lib/toast';
import { codesMatch } from '../appointmentCode';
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
} from '../shared/validation';
import { ThemeProvider } from '../theme';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { SignOutControl } from '../components/SignOutControl';
import { BrandShowcase } from '../components/BrandShowcase';
import { SidebarStatusPanel } from '../components/SidebarStatusPanel';
import { CalendarSkeleton, ChartSkeleton, FieldError, invalidField, ListSkeleton, Skeleton, SkeletonRegion, StatCardSkeleton, TableSkeleton } from '../shared/ui';
import { DataOriginNote, LineChart, type LineAxisPoint, type LineSeries } from '../components/charts';
import { AccountsIcon, AttendanceIcon, CalendarIcon, DashboardIcon, PaymentsIcon, StaffIcon } from '../components/icons';
import { useDialogBehavior } from '../components/useDialogBehavior';
import { clearAccountSession, currentSession, readAccountSession, readLoginSession, storeAccountSession, type AccountRole } from '../session';
import { ImageUploadField, type ImageUploadHandle } from '../shared/imageUpload';
import { CheckboxMultiSelect, TagMultiSelect, ToggleSwitch } from '../shared/profileFields';
import { CustomerAvatar } from '../components/CustomerAvatar';
import { ReviewPhotos } from '../components/ReviewPhotos';
import { PaymentDetailModal } from '../components/PaymentDetailModal';
import { AppointmentCodeInput } from '../components/AppointmentCodeInput';
import { RecordPaymentModal, type RecordPaymentOption } from '../components/RecordPaymentModal';
import { PaymentSettingsPanel } from '../components/PaymentSettingsPanel';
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
} from '../payments';
import {
  canManageReviewPhotos,
  insertPhoto,
  removePhoto,
  sortPhotos,
  type ReviewPhoto,
} from '../reviewPhotos';
import { useAppointmentsQuery, toAppointmentRow, type AppointmentRow } from '../appointmentsQuery';
import { currentManilaDateKey, currentManilaMonthKey, manilaDateKey, selectMonthBookings } from '../dashboard-month';
import { AttendancePanel } from '../attendance/AttendancePanel';
import { StaffCredentialsPanel, issueStaffPassword, type StaffCredentials } from '../components/StaffCredentialsPanel';


export type Review = {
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

export type TableRow = {
  id: string;
  accountId?: string;
  user: string;
  email: string;
  role: string;
  status: 'Active' | 'Deactivated' | 'On Vacation';
  lastLogin: string;
  action?: string;
};

export type StaffRow = {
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


/**
 * The roles vocabulary the interface already offers for salon staff: the role
 * labels used across the staff directory and the account roles offered when an
 * account is created. Covered roles are picked from this list, and a role that
 * is not listed can still be added as a custom tag.
 */
export const COVERED_ROLE_VOCABULARY = ['Stylist', 'Senior Stylist', 'Nail Tech', 'Manager', 'Staff'];

export const weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const APPOINTMENT_STATUS_TEXT: Record<string, string> = {
  RESERVED: 'Reserved',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
};

export const SIDEBAR_STATUS_ORDER = ['CONFIRMED', 'RESERVED', 'NO_SHOW', 'COMPLETED', 'CANCELLED'] as const;

export const APPOINTMENT_STATUS_BADGE: Record<string, string> = {
  CONFIRMED: 'status-confirmed',
  RESERVED: 'status-reserved',
  NO_SHOW: 'status-noshow',
  COMPLETED: 'status-completed',
  CANCELLED: 'status-cancelled',
};


export function appointmentStatusText(status: string): string {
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
export const APPOINTMENT_CHART_COLOR: Record<string, string> = {
  CONFIRMED: 'confirmed',
  RESERVED: 'reserved',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'noshow',
};

/** A calendar date as "Oct 22", for naming a period on a chart. */
/** A request date, shown as a readable calendar date. */
export function formatRequestDate(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function shortDate(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  if (!year || !month || !day) return key;
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function appointmentStatusBadge(status: string): string {
  return APPOINTMENT_STATUS_BADGE[status] ?? 'status-noshow';
}

export function isPastNonterminal(appointment: { appointmentDate: string; status: string }, todayKey: string): boolean {
  return appointment.appointmentDate < todayKey && (appointment.status === 'CONFIRMED' || appointment.status === 'RESERVED');
}

/** Service completion only after the appointment's end time (server rule). */
export function canCompleteService(appointment: AppointmentRow): boolean {
  return `${appointment.appointmentDate}T${appointment.endTime}` <= new Date().toISOString().slice(0, 16);
}

export function normalizeWeeklySchedule(days: any[] = []): Array<{ dayOfWeek: number; enabled: boolean; startTime: string; endTime: string }> {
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

export function summarizeSchedule(days: Array<{ dayOfWeek: number; enabled: boolean; startTime: string; endTime: string }>) {
  const active = days.filter((day) => day.enabled);
  if (!active.length) return 'No recurring schedule';
  return active.map((day) => `${weekDayLabels[day.dayOfWeek - 1]} ${day.startTime}-${day.endTime}`).join(' · ');
}

// --- staff-schedule saving (per-row API contract) --------------------------

export type ScheduleRowLite = { id: string; isActive: boolean; startTime: string; endTime: string };

/**
 * The next occurrence of a weekday (1=Mon..7=Sun) as the effectiveFrom the
 * create API requires: an ISO datetime strictly in the future, computed on the
 * studio's Asia/Manila calendar.
 */
export function nextWeekdayIso(dayOfWeek: number): string {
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
export function friendlyScheduleFailure(status: number, serverMessage?: string): string {
  const detail = (serverMessage ?? '').trim();
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return "You don't have permission to make this change.";
  if (status === 404) return 'That schedule entry no longer exists. Reload the page and try again.';
  if (detail && detail.toLowerCase() !== 'validation failed') return detail;
  return "We couldn't save this schedule. Please check the selected staff member and times, then try again.";
}

/** One per-row schedule call against the real API contract (row id + flat body). */
export async function callScheduleApi(method: 'POST' | 'PATCH' | 'DELETE', url: string, body: unknown, token: string): Promise<void> {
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
export function staffSpecialtyIds(staff: any): string[] {
  const rows = Array.isArray(staff?.specialties)
    ? staff.specialties
    : Array.isArray(staff?.staffCategories)
      ? staff.staffCategories
      : [];
  return rows
    .map((entry: any) => String(entry?.categoryId ?? entry?.category?.id ?? entry?.id ?? (typeof entry === 'string' ? entry : '')))
    .filter((id: string) => id.length > 0);
}


export type ServiceRecord = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  isActive: boolean;
  imageUrl?: string | null;
  /** Uploaded gallery photos (at most ten), lowest position first. */
  images?: Array<{ id: string; position: number; url: string }>;
};

export type CategoryRecord = { id: string; name: string; isActive: boolean };


export interface ScheduleRequestRow {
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


export type TimeOffRecord = {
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
export type StaffEditValues = {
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
export function mergeStaffEditValues(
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
export function accountRoleLabel(role: string): string {
  return ({ ADMIN: 'Super Admin', MANAGER: 'Manager', STAFF: 'Staff', CUSTOMER: 'Customer' } as Record<string, string>)[role] ?? role;
}


export function useReviewData() {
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

export type LoadState = 'loading' | 'ready' | 'error';

export function useAccountData() {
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

export function useStaffData() {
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
export function accountLabel(email?: string): string {
  if (!email) return 'Signed in';
  return email
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

