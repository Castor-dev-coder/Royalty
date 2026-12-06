import { useEffect, useMemo, useState } from 'react';
import { apiFetch, authHeader, getAccessToken } from '../api';
import { useAppointmentsQuery } from '../appointmentsQuery';
import { ResultModal } from '../components/Modals';
import { showToast } from '../lib/toast';
import { currentSession } from '../session';
import { checkImageFile, IMAGE_ACCEPT, uploadImageFile } from '../shared/imageUpload';

/**
 * Shop-side reviews: administrators and managers record the review a
 * customer would have left for a completed appointment. The form mirrors
 * the API contract exactly — one completed, not-yet-reviewed appointment,
 * the four 1–5 category ratings (service, products, staff, time
 * management), an optional comment of at most 2000 characters, and up to
 * five photos (images only; the server compresses them through the shared
 * pipeline). The API re-checks the role, the appointment state, and the
 * one-review-per-appointment rule; this page only prepares the payload.
 */

const MAX_REVIEW_PHOTOS = 5;
const MAX_COMMENT_LENGTH = 2000;

const RATING_FIELDS = [
  { key: 'service', label: 'Service', hint: 'Quality of the service received' },
  { key: 'products', label: 'Products', hint: 'Products used during the service' },
  { key: 'staff', label: 'Staff', hint: 'Care and attention from the staff' },
  { key: 'timeManagement', label: 'Time Management', hint: 'Punctuality and pacing of the visit' },
] as const;

type RatingKey = (typeof RATING_FIELDS)[number]['key'];
type Ratings = Record<RatingKey, number>;

interface ShopReview {
  id: string;
  overallRating: number;
  rating: number;
  ratings: Ratings | null;
  comment: string | null;
  customerName: string | null;
  createdAt: string;
  photos: Array<{ position: number; url: string }>;
  appointment: {
    id: string;
    appointmentCode: string;
    appointmentDate: string;
    services: Array<{ serviceName: string }>;
  } | null;
  service: { id: string; name: string } | null;
}

interface PendingPhoto {
  file: File;
  preview: string;
}

const EMPTY_RATINGS: Ratings = { service: 0, products: 0, staff: 0, timeManagement: 0 };

function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Recent' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function RatingField({ label, hint, value, onChange, disabled }: {
  label: string;
  hint: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="review-rating-field">
      <legend className="field-label">{label}</legend>
      <div className="review-rating-stars" role="group" aria-label={`${label} rating`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className={`review-rating-star${star <= value ? ' selected' : ''}`}
            aria-pressed={star === value}
            aria-label={`${label}: ${star} star${star === 1 ? '' : 's'}`}
            disabled={disabled}
            onClick={() => onChange(star)}
          >
            ★
          </button>
        ))}
        <span className="review-rating-value">{value > 0 ? `${value} / 5` : 'Not rated'}</span>
      </div>
      <small className="form-hint">{hint}</small>
    </fieldset>
  );
}

export function ReviewManagementPage() {
  const { appointments, loading: appointmentsLoading } = useAppointmentsQuery();
  const role = currentSession(getAccessToken())?.role ?? null;
  const canReview = role === 'ADMIN' || role === 'MANAGER';

  const [reviews, setReviews] = useState<ShopReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [targetType, setTargetType] = useState<'appointment' | 'service'>('appointment');
  const [appointmentId, setAppointmentId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [serviceOptions, setServiceOptions] = useState<Array<{ id: string; name: string; categoryName?: string; isActive?: boolean }>>([]);
  const [customerName, setCustomerName] = useState('');
  const [ratings, setRatings] = useState<Ratings>(EMPTY_RATINGS);
  const [comment, setComment] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Set once the review row exists but its photos are still uploading, so a
  // failed photo can be retried without filing the review twice.
  const [createdReviewId, setCreatedReviewId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ success: boolean; title: string; message: string } | null>(null);

  const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

  async function loadReviews() {
    const token = getAccessToken();
    setReviewsLoading(true);
    try {
      const response = await apiFetch(`${baseUrl}/reviews?page=1&limit=100`, {
        headers: authHeader(token),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? payload?.message ?? 'Unable to load reviews.');
      setReviews(Array.isArray(payload?.data?.reviews) ? payload.data.reviews : []);
      setLoadError('');
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Unable to load reviews.');
    } finally {
      setReviewsLoading(false);
    }
  }

  useEffect(() => {
    void loadReviews();
    // Active services for service-targeted reviews.
    const token = getAccessToken();
    if (token) {
      void apiFetch(`${baseUrl}/services`, { headers: authHeader(token) })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          const rows = Array.isArray(payload?.data?.services) ? payload.data.services : [];
          setServiceOptions(rows.filter((s: { isActive?: boolean }) => s.isActive !== false));
        })
        .catch(() => setServiceOptions([]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reviewedAppointmentIds = useMemo(
    () => new Set(reviews.map((review) => review.appointment?.id).filter(Boolean)),
    [reviews],
  );

  const eligibleAppointments = useMemo(
    () => appointments.filter((appointment) =>
      appointment.status === 'COMPLETED' && appointment.id && !reviewedAppointmentIds.has(appointment.id)),
    [appointments, reviewedAppointmentIds],
  );

  function handleAppointmentChange(nextAppointmentId: string) {
    setAppointmentId(nextAppointmentId);
    // Prefill the name from the booking's customer so the manager only has
    // to correct it when the booking was made under a different name.
    const selected = appointments.find((appointment) => appointment.id === nextAppointmentId);
    const bookedName = (selected?.customerName ?? '').trim();
    setCustomerName(bookedName && bookedName !== 'Customer' ? bookedName : '');
  }

  async function handlePhotoFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoError('');
    const accepted: PendingPhoto[] = [];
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
      const room = MAX_REVIEW_PHOTOS - current.length;
      if (accepted.length > room) {
        setPhotoError(`A review can have at most ${MAX_REVIEW_PHOTOS} photos. Only the first ${Math.max(room, 0)} new photo(s) were added.`);
      }
      return [...current, ...accepted.slice(0, Math.max(room, 0))];
    });
  }

  function removePendingPhoto(indexToRemove: number) {
    setPendingPhotos((current) => current.filter((_, index) => {
      if (index === indexToRemove) URL.revokeObjectURL(current[index]!.preview);
      return index !== indexToRemove;
    }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!createdReviewId) {
      if (targetType === 'appointment' && !appointmentId) {
        setError('Choose a completed appointment to review.');
        return;
      }
      if (targetType === 'service' && !serviceId) {
        setError('Choose a service to review.');
        return;
      }
      if (!customerName.trim()) {
        setError('Enter the customer’s name for this review.');
        return;
      }
      if (customerName.trim().length > 100) {
        setError('Keep the customer name under 100 characters.');
        return;
      }
      const missing = RATING_FIELDS.find((field) => ratings[field.key] < 1 || ratings[field.key] > 5);
      if (missing) {
        setError(`Give the ${missing.label.toLowerCase()} rating (1 to 5 stars).`);
        return;
      }
      if (comment.length > MAX_COMMENT_LENGTH) {
        setError(`Keep the comment under ${MAX_COMMENT_LENGTH} characters.`);
        return;
      }
    }

    const token = getAccessToken();
    if (!token) {
      setError('Sign in with an administrator or manager account to create a review.');
      return;
    }

    setBusy(true);
    try {
      let reviewId = createdReviewId;
      if (!reviewId) {
        const response = await apiFetch(`${baseUrl}/reviews`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader(token) },
          body: JSON.stringify({
            ...(targetType === 'service' ? { serviceId } : { appointmentId }),
            ratings,
            reviewerName: customerName.trim(),
            ...(comment.trim() ? { comment: comment.trim() } : {}),
          }),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error?.message ?? payload?.message ?? 'Unable to save the review.');
        reviewId = String(payload?.data?.review?.id ?? '');
        if (!reviewId) throw new Error('The review was saved, but its id was not returned. Reload the page before retrying.');
        setCreatedReviewId(reviewId);
      }

      // Photos upload one by one through the same compression pipeline as
      // service and staff images; the review already exists at this point.
      const queue = [...pendingPhotos];
      let uploadedCount = 0;
      for (const photo of queue) {
        try {
          // eslint-disable-next-line no-await-in-loop -- positions are assigned in order, one request at a time
          await uploadImageFile(`${baseUrl}/reviews/${reviewId}/photos`, photo.file);
          uploadedCount += 1;
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'A photo could not be uploaded.';
          setPendingPhotos(queue.slice(uploadedCount));
          setError(`The review was saved, but a photo upload failed: ${message} Use “Retry photo uploads” to try the remaining photos.`);
          await loadReviews();
          return;
        }
      }

      setPendingPhotos([]);
      setAppointmentId('');
      setServiceId('');
      setCustomerName('');
      setRatings(EMPTY_RATINGS);
      setComment('');
      setCreatedReviewId(null);
      await loadReviews();
      showToast('success', 'Review saved.');
      setOutcome({
        success: true,
        title: 'Review added',
        message: uploadedCount > 0
          ? `The shop review was saved with ${uploadedCount} photo${uploadedCount === 1 ? '' : 's'}.`
          : 'The shop review was saved and is now visible with the other reviews.',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save the review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="panel review-management">
        <div className="panel-header compact">
          <h3>Create a shop review</h3>
          <span>{targetType === 'service' ? 'Direct for a service' : 'Completed appointments'}</span>
        </div>
        {!canReview ? (
          <p className="empty-list">Only administrators and managers can create shop reviews. Sign in with a manager or administrator account to record one.</p>
        ) : (
          <form onSubmit={submit} noValidate>
            <fieldset className="review-target-toggle">
              <legend className="field-label">REVIEW FOR</legend>
              <div className="review-target-options">
                <label>
                  <input
                    type="radio"
                    name="review-target"
                    checked={targetType === 'appointment'}
                    disabled={busy || Boolean(createdReviewId)}
                    onChange={() => setTargetType('appointment')}
                  /> Completed appointment
                </label>
                <label>
                  <input
                    type="radio"
                    name="review-target"
                    checked={targetType === 'service'}
                    disabled={busy || Boolean(createdReviewId)}
                    onChange={() => setTargetType('service')}
                  /> Service (no appointment needed)
                </label>
              </div>
            </fieldset>

            {targetType === 'appointment' ? (
              <>
                <label className="field-label">APPOINTMENT
                  <select
                    className="modal-input"
                    value={appointmentId}
                    disabled={appointmentsLoading || busy || Boolean(createdReviewId)}
                    onChange={(event) => handleAppointmentChange(event.target.value)}
                    aria-label="Completed appointment to review"
                  >
                    <option value="">{appointmentsLoading ? 'Loading completed appointments…' : 'Choose a completed appointment…'}</option>
                    {eligibleAppointments.map((appointment) => (
                      <option key={appointment.id} value={appointment.id}>
                        {appointment.code} — {appointment.customerName ?? 'Customer'} — {appointment.serviceNames} — {appointment.appointmentDate}
                      </option>
                    ))}
                  </select>
                </label>
                {!appointmentsLoading && eligibleAppointments.length === 0 && !createdReviewId && (
                  <p className="form-hint">No completed appointment is waiting for a review. Switch to a service review if there is no booking to attach this review to.</p>
                )}
              </>
            ) : (
              <label className="field-label">SERVICE
                <select
                  className="modal-input"
                  value={serviceId}
                  disabled={busy || Boolean(createdReviewId)}
                  onChange={(event) => setServiceId(event.target.value)}
                  aria-label="Service to review"
                >
                  <option value="">Choose a service…</option>
                  {serviceOptions.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}{service.categoryName ? ` — ${service.categoryName}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="field-label">CUSTOMER NAME
              <input
                className="modal-input"
                value={customerName}
                disabled={busy || Boolean(createdReviewId)}
                onChange={(event) => setCustomerName(event.target.value)}
                maxLength={100}
                placeholder="Name shown on the public review"
                aria-label="Customer name"
              />
            </label>
            <small className="form-hint">This is the name visitors see on the review instead of a generic label. For appointment reviews it pre-fills from the booking and can be corrected.</small>

            <div className="review-ratings-grid">
              {RATING_FIELDS.map((field) => (
                <RatingField
                  key={field.key}
                  label={field.label}
                  hint={field.hint}
                  value={ratings[field.key]}
                  disabled={busy || Boolean(createdReviewId)}
                  onChange={(value) => setRatings((current) => ({ ...current, [field.key]: value }))}
                />
              ))}
            </div>

            <label className="field-label">COMMENT (OPTIONAL)
              <textarea
                className="modal-input"
                value={comment}
                disabled={busy || Boolean(createdReviewId)}
                onChange={(event) => setComment(event.target.value)}
                maxLength={MAX_COMMENT_LENGTH}
                rows={4}
                placeholder="What stood out about this visit?"
              />
            </label>
            <small className="form-hint">{comment.length} / {MAX_COMMENT_LENGTH} characters</small>

            <div className="service-upload-field review-photo-picker">
              <span className="field-label">REVIEW PHOTOS (UP TO {MAX_REVIEW_PHOTOS}, IMAGES ONLY)</span>
              {pendingPhotos.length > 0 && (
                <div className="review-photo-thumbs">
                  {pendingPhotos.map((photo, index) => (
                    <figure key={`${photo.file.name}-${index}`} className="review-photo-thumb">
                      <img src={photo.preview} alt={`Review photo ${index + 1} preview`} />
                      <figcaption>
                        <span>Photo {index + 1}</span>
                        <button type="button" className="link-button danger-link" disabled={busy} onClick={() => removePendingPhoto(index)}>Remove</button>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
              <label className={`service-upload-dropzone review-photo-dropzone${pendingPhotos.length > 0 ? ' filled' : ''}`}>
                <input
                  type="file"
                  className="service-upload-input"
                  accept={IMAGE_ACCEPT}
                  multiple
                  disabled={busy || pendingPhotos.length >= MAX_REVIEW_PHOTOS}
                  aria-label="Review photos"
                  onChange={(event) => {
                    void handlePhotoFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
                <span className="service-upload-placeholder">
                  <span className="upload-icon" aria-hidden="true">⇪</span>
                  <span>
                    {pendingPhotos.length >= MAX_REVIEW_PHOTOS
                      ? `Maximum of ${MAX_REVIEW_PHOTOS} photos reached. Remove one to add another.`
                      : `Click to add images (JPG, PNG, WebP, AVIF, GIF or TIFF — no videos, max 10MB each). ${pendingPhotos.length} of ${MAX_REVIEW_PHOTOS} added.`}
                  </span>
                </span>
              </label>
              {photoError && <p className="file-hint-warning" role="alert">{photoError}</p>}
              <small className="form-hint">Photos are compressed by the studio image pipeline when they are uploaded.</small>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="review-form-actions">
              <button type="submit" className="primary-action" disabled={busy}>
                {busy ? 'Saving…' : createdReviewId ? 'Retry photo uploads' : 'Save review'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="panel review-management-list">
        <div className="panel-header compact">
          <h3>Reviews on record</h3>
          <span>{reviews.length} shown</span>
        </div>
        {reviewsLoading && <p className="empty-list" role="status">Loading reviews…</p>}
        {loadError && <p className="form-error" role="alert">{loadError}</p>}
        {!reviewsLoading && !loadError && reviews.length === 0 && (
          <p className="empty-list">No reviews yet. Reviews recorded here, and any left by customers, will be listed here.</p>
        )}
        <div className="shop-review-list">
          {reviews.map((review) => {
            const overall = review.overallRating ?? review.rating;
            return (
              <article key={review.id} className="shop-review-item">
                <div className="review-head">
                  <strong>
                    {review.service?.name || review.appointment?.services?.map((service) => service.serviceName).filter(Boolean).join(', ') || 'Salon appointment'}
                  </strong>
                  <span>{review.customerName || 'Verified customer'} · {formatReviewDate(review.createdAt)}{review.appointment?.appointmentCode ? ` · ${review.appointment.appointmentCode}` : ''}</span>
                </div>
                <div className="stars" aria-label={`Rated ${overall} stars`}>{'★★★★★'.slice(0, Math.round(overall))}</div>
                {review.ratings && (
                  <p className="shop-review-ratings">
                    {RATING_FIELDS.map((field) => (
                      <span key={field.key}>{field.label} {review.ratings?.[field.key] ?? '—'}/5</span>
                    ))}
                  </p>
                )}
                <p>{review.comment || 'Rated without a written comment.'}</p>
                {review.photos.length > 0 && (
                  <div className="shop-review-photos">
                    {review.photos.map((photo) => (
                      <img key={photo.position} src={photo.url} alt={`Photo ${photo.position} from this review`} loading="lazy" />
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {outcome && <ResultModal {...outcome} onClose={() => setOutcome(null)} />}
    </>
  );
}
