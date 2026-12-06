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
import { checkImageFile, IMAGE_ACCEPT, uploadImageFile } from '../shared/imageUpload';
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

export function ServiceManagementPage() {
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

export function ServiceEditorModal({ service, categories, onClose, onSave, onSaved }: {
  service: ServiceRecord | null;
  categories: CategoryRecord[];
  onClose: () => void;
  onSave: (values: { categoryId: string; name: string; description: string; price: number; durationMinutes: number }, service: ServiceRecord | null) => Promise<string | null>;
  onSaved: (summary: { name: string; isEdit: boolean }) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const dialogRef = useDialogBehavior<HTMLFormElement>(onClose);

  // Service gallery: up to ten photos. Existing uploaded photos (and the
  // legacy single image, when a service has no gallery rows yet) are shown
  // as thumbnails; removals and new files are staged here and applied only
  // after the service itself saves, so cancelling changes nothing.
  const MAX_SERVICE_PHOTOS = 10;
  const [existingPhotos, setExistingPhotos] = useState<Array<{ id?: string; url: string }>>(() =>
    service?.images && service.images.length > 0
      ? [...service.images].sort((a, b) => a.position - b.position).map((photo) => ({ id: photo.id, url: photo.url }))
      : service?.imageUrl
        ? [{ url: service.imageUrl }]
        : [],
  );
  const [removedPhotoIds, setRemovedPhotoIds] = useState<Set<string>>(new Set());
  const [removedLegacyPhoto, setRemovedLegacyPhoto] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<Array<{ file: File; preview: string }>>([]);
  const [photoError, setPhotoError] = useState('');
  const pendingPhotosRef = useRef<Array<{ file: File; preview: string }>>([]);
  pendingPhotosRef.current = pendingPhotos;
  useEffect(() => () => {
    pendingPhotosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
  }, []);
  const visibleExistingCount = existingPhotos.filter((photo) => !photo.id || !removedPhotoIds.has(photo.id)).length - (removedLegacyPhoto ? 1 : 0);
  const galleryCount = Math.max(0, visibleExistingCount) + pendingPhotos.length;

  async function handleServicePhotoFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoError('');
    const accepted: Array<{ file: File; preview: string }> = [];
    for (const file of Array.from(files)) {
      // eslint-disable-next-line no-await-in-loop -- sequential checks keep previews and messages in file order
      const problem = await checkImageFile(file);
      if (problem) {
        setPhotoError(problem);
        continue;
      }
      accepted.push({ file, preview: URL.createObjectURL(file) });
    }
    if (accepted.length === 0) return;
    setPendingPhotos((current) => {
      const room = MAX_SERVICE_PHOTOS - (Math.max(0, visibleExistingCount) + current.length);
      if (accepted.length > room) {
        setPhotoError(`A service can have at most ${MAX_SERVICE_PHOTOS} photos. Only the first ${Math.max(room, 0)} new photo(s) were added.`);
      }
      return [...current, ...accepted.slice(0, Math.max(room, 0))];
    });
  }

  function removeExistingPhoto(photo: { id?: string; url: string }) {
    if (photo.id) {
      setRemovedPhotoIds((current) => new Set(current).add(photo.id!));
    } else {
      setRemovedLegacyPhoto(true);
    }
  }

  function removePendingServicePhoto(indexToRemove: number) {
    setPendingPhotos((current) => current.filter((photo, index) => {
      if (index === indexToRemove) URL.revokeObjectURL(photo.preview);
      return index !== indexToRemove;
    }));
  }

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

      // Gallery changes are stored against the saved service, so they are
      // applied after the service exists: staged removals first, then the
      // staged uploads one by one through the shared compression pipeline.
      const needsGalleryChanges = removedPhotoIds.size > 0 || removedLegacyPhoto || pendingPhotos.length > 0;
      if (needsGalleryChanges) {
        if (!savedId) {
          throw new Error('The service was saved, but its photos could not be updated because the service id was not returned.');
        }
        if (removedLegacyPhoto && pendingPhotos.length === 0) {
          throw new Error('Choose a replacement service photo, or keep the current photo.');
        }
        const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
        const galleryToken = getAccessToken();
        for (const photoId of removedPhotoIds) {
          // eslint-disable-next-line no-await-in-loop -- removals run in order before uploads refill positions
          const removal = await apiFetch(`${baseUrl}/services/${savedId}/images/${photoId}`, {
            method: 'DELETE',
            headers: { ...authHeader(galleryToken) },
          });
          if (!removal.ok) {
            const payload = await removal.json().catch(() => null);
            throw new Error(payload?.error?.message ?? payload?.message ?? 'A service photo could not be removed.');
          }
        }
        let startIndex = 0;
        if (removedLegacyPhoto && pendingPhotos.length > 0) {
          // The legacy single-image endpoint replaces the primary photo (and
          // deletes the old file); later photos join the gallery proper.
          await uploadImageFile(`${baseUrl}/services/${savedId}/image`, pendingPhotos[0]!.file);
          startIndex = 1;
        }
        for (let index = startIndex; index < pendingPhotos.length; index += 1) {
          // eslint-disable-next-line no-await-in-loop -- positions are assigned in order, one request at a time
          await uploadImageFile(`${baseUrl}/services/${savedId}/images`, pendingPhotos[index]!.file);
        }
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

        <div className="service-upload-field">
          <span className="field-label">SERVICE PHOTOS (UP TO {MAX_SERVICE_PHOTOS})</span>
          {(visibleExistingCount > 0 || pendingPhotos.length > 0) && (
            <div className="service-photo-thumbs">
              {existingPhotos
                .filter((photo) => (photo.id ? !removedPhotoIds.has(photo.id) : !removedLegacyPhoto))
                .map((photo, index) => (
                  <figure key={photo.id ?? photo.url} className="service-photo-thumb">
                    <img src={photo.url} alt={`Service photo ${index + 1}`} />
                    <figcaption>
                      <span>Photo {index + 1}{index === 0 ? ' · main' : ''}</span>
                      <button type="button" className="link-button danger-link" disabled={busy} onClick={() => removeExistingPhoto(photo)}>Remove</button>
                    </figcaption>
                  </figure>
                ))}
              {pendingPhotos.map((photo, index) => (
                <figure key={`${photo.file.name}-${index}`} className="service-photo-thumb">
                  <img src={photo.preview} alt={`New service photo ${index + 1} preview`} />
                  <figcaption>
                    <span>New {index + 1}</span>
                    <button type="button" className="link-button danger-link" disabled={busy} onClick={() => removePendingServicePhoto(index)}>Remove</button>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <label className={`service-upload-dropzone${galleryCount > 0 ? ' filled' : ''}`}>
            <input
              type="file"
              className="service-upload-input"
              accept={IMAGE_ACCEPT}
              multiple
              disabled={busy || galleryCount >= MAX_SERVICE_PHOTOS}
              aria-label="Service photos"
              onChange={(event) => {
                void handleServicePhotoFiles(event.target.files);
                event.target.value = '';
              }}
            />
            <span className="service-upload-placeholder">
              <span className="upload-icon" aria-hidden="true">⇪</span>
              <span>
                {galleryCount >= MAX_SERVICE_PHOTOS
                  ? `Maximum of ${MAX_SERVICE_PHOTOS} photos reached. Remove one to add another.`
                  : `Click to add images (JPG, PNG, WebP, AVIF, GIF or TIFF — no videos, max 10MB each). ${galleryCount} of ${MAX_SERVICE_PHOTOS} added.`}
              </span>
            </span>
            {photoError && <p className="file-hint-warning" role="alert">{photoError}</p>}
          </label>
          <small className="form-hint">The first photo is the main catalogue image. Photos are compressed by the studio image pipeline when they are uploaded.</small>
        </div>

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

export function CategoryManagerModal({ categories, onClose, onChanged, onOutcome }: {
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


