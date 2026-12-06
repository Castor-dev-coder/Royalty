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

import {
  APPOINTMENT_CHART_COLOR,
  APPOINTMENT_STATUS_BADGE,
  APPOINTMENT_STATUS_TEXT,
  COVERED_ROLE_VOCABULARY,
  CategoryRecord,
  LoadState,
  Review,
  SIDEBAR_STATUS_ORDER,
  ScheduleRequestRow,
  ScheduleRowLite,
  ServiceRecord,
  StaffEditValues,
  StaffRow,
  TableRow,
  TimeOffRecord,
  accountLabel,
  accountRoleLabel,
  appointmentStatusBadge,
  appointmentStatusText,
  callScheduleApi,
  canCompleteService,
  formatRequestDate,
  friendlyScheduleFailure,
  isPastNonterminal,
  mergeStaffEditValues,
  nextWeekdayIso,
  normalizeWeeklySchedule,
  shortDate,
  staffSpecialtyIds,
  summarizeSchedule,
  useAccountData,
  useReviewData,
  useStaffData,
  weekDayLabels,
} from '../lib/adminCore';
import { ConfirmModal, ResultModal } from '../components/Modals';

export function StaffManagementPage() {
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


export function StaffEditModal({ staff, onClose, onSaved }: { staff: StaffRow; onClose: () => void; onSaved: () => void }) {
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

export function TimeOffModal({ entry, onClose, onSave }: {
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

