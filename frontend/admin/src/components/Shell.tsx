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

import { LoginPage } from './LoginPage';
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

export const navSections = [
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
export const staffNavSections = [
  {
    label: 'Operations',
    items: [
      { label: 'Appointments & Calendar', to: '/appointments', Icon: CalendarIcon },
      { label: 'Attendance', to: '/attendance', Icon: AttendanceIcon },
    ],
  },
];

export const STAFF_PATHS = new Set(['/appointments', '/attendance']);


export function Shell() {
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
    if (location.pathname === '/reviews') return 'Shop Reviews';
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
                          : location.pathname === '/reviews'
                            ? 'Record a review for a completed appointment, with ratings and photos.'
                        : 'Overview of bookings, revenue, and customer insights.'}
              </p>
            </div>
            <div className="page-header-actions">
              <ThemeSwitch />
            </div>
          </section>


          {(location.pathname === '/' || location.pathname === '/services' || location.pathname === '/reviews') && !isStaff && (
            <nav className="dashboard-tabs" aria-label="Dashboard sections">
              <NavLink to="/" end className={({ isActive }) => `dashboard-tab${isActive ? ' active' : ''}`}>Overview</NavLink>
              <NavLink to="/services" className={({ isActive }) => `dashboard-tab${isActive ? ' active' : ''}`}>Service Management</NavLink>
              <NavLink to="/reviews" className={({ isActive }) => `dashboard-tab${isActive ? ' active' : ''}`}>Reviews</NavLink>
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

