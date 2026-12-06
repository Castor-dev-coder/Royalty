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

export function BusinessDashboardPage() {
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

