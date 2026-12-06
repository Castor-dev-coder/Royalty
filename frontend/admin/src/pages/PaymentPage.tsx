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

export function PaymentPage() {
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

