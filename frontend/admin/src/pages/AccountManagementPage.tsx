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

export function AccountManagementPage() {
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

export function AccountCreationModal({ onClose }: { onClose: () => void }) {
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


