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

export function AppointmentPage() {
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

