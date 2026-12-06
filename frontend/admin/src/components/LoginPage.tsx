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


export function LoginPage({ onLogin, sessionExpired = false }: { onLogin: (role: AccountRole | null) => void; sessionExpired?: boolean }) {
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

