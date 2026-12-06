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


export function ConfirmModal({ title, message, confirmLabel, danger, onClose, onConfirm, onError }: {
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


export function ResultModal({ success, title, message, onClose }: { success: boolean; title: string; message: string; onClose: () => void }) {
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

