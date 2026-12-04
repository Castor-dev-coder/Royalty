import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CustomerInitials from './CustomerInitials.jsx'
import Dialog from './Dialog.jsx'
import RatingStars from './RatingStars.jsx'
import SafeImage from './SafeImage.jsx'
import { SALON_ADDRESS } from '../lib/salon.js'
import { servicePhotoAlt, servicePhotos } from '../lib/serviceGallery.js'
import { summarizeReviews } from '../lib/reviewSummary.js'

function formatPeso(amount) {
  const value = Number(amount)
  if (!Number.isFinite(value)) return '—'
  return `₱${value.toLocaleString('en-PH', { minimumFractionDigits: 0 })}`
}

function formatReviewDate(iso) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function PhotoCarousel({ photos, serviceName }) {
  const [index, setIndex] = useState(0)
  const dragStart = useRef(null)
  const photo = photos[index]

  function goTo(nextIndex) {
    const count = photos.length
    if (count === 0) return
    setIndex(((nextIndex % count) + count) % count)
  }

  function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    dragStart.current = { x: event.clientX, y: event.clientY }
  }

  function handlePointerUp(event) {
    const start = dragStart.current
    dragStart.current = null
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy)) return
    goTo(dx < 0 ? index + 1 : index - 1)
  }

  return (
    <div aria-label={`${serviceName} photo gallery`} aria-roledescription="carousel" className="min-w-0">
      <div className="flex min-w-0 items-stretch gap-3">
        <div className="hidden w-[64px] shrink-0 flex-col gap-2 lg:flex">
          {photos.map((source, photoIndex) => (
            <button
              aria-label={`Show photo ${photoIndex + 1} of ${photos.length}`}
              aria-pressed={photoIndex === index}
              className={`aspect-square cursor-pointer overflow-hidden rounded-[9px] border bg-[#17150f] transition-opacity ${
                photoIndex === index
                  ? 'border-[var(--gold)] opacity-100'
                  : 'border-[rgba(212,180,92,0.24)] opacity-65 hover:opacity-100'
              }`}
              key={source}
              onClick={() => goTo(photoIndex)}
              type="button"
            >
              <SafeImage
                alt=""
                className="block size-full object-cover"
                loading="lazy"
                src={source}
              />
            </button>
          ))}
        </div>

        <div
          className="relative min-w-0 flex-1 cursor-grab touch-pan-y overflow-hidden rounded-[14px] border border-[rgba(212,180,92,0.28)] bg-[linear-gradient(135deg,#29241a,#151515_55%,#2b2518)] active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          <div className="aspect-square w-full">
            <SafeImage
              alt={servicePhotoAlt(serviceName, index)}
              className="block size-full object-cover"
              draggable={false}
              src={photo}
            />
          </div>

          <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[rgba(245,242,237,0.28)] bg-black/55 px-2.5 py-1 text-[10px] font-semibold tracking-[0.16em] text-[#f5f2ed] uppercase backdrop-blur-sm">
            <span className="size-1.5 rounded-full bg-[var(--gold-bright)]" aria-hidden="true" />
            Royalty studio
          </span>

          {photos.length > 1 && (
            <>
              <button
                aria-label="Previous service photo"
                className="absolute top-1/2 left-2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[rgba(245,242,237,0.35)] bg-black/45 text-[#f5f2ed] backdrop-blur-sm transition-colors hover:bg-black/70"
                onClick={() => goTo(index - 1)}
                type="button"
              >
                <svg aria-hidden="true" className="w-[18px] fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                aria-label="Next service photo"
                className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[rgba(245,242,237,0.35)] bg-black/45 text-[#f5f2ed] backdrop-blur-sm transition-colors hover:bg-black/70"
                onClick={() => goTo(index + 1)}
                type="button"
              >
                <svg aria-hidden="true" className="w-[18px] fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </>
          )}

          <span
            aria-live="polite"
            className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold tracking-[0.08em] text-[#f5f2ed] tabular-nums"
          >
            {index + 1} / {photos.length}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex gap-2 lg:hidden">
        {photos.map((source, photoIndex) => (
          <button
            aria-label={`Show photo ${photoIndex + 1} of ${photos.length}`}
            aria-pressed={photoIndex === index}
            className={`aspect-square w-[58px] shrink-0 cursor-pointer overflow-hidden rounded-[8px] border bg-[#17150f] transition-opacity ${
              photoIndex === index
                ? 'border-[var(--gold)] opacity-100'
                : 'border-[rgba(212,180,92,0.24)] opacity-65'
            }`}
            key={source}
            onClick={() => goTo(photoIndex)}
            type="button"
          >
            <SafeImage alt="" className="block size-full object-cover" loading="lazy" src={source} />
          </button>
        ))}
      </div>
    </div>
  )
}

function ReviewBreakdown({ summary }) {
  return (
    <div className="grid gap-5 sm:grid-cols-[168px_minmax(0,1fr)] sm:gap-7">
      <div className="flex items-center gap-4 sm:block sm:text-center">
        <p className="m-0 font-[var(--serif)] text-[46px] leading-none font-semibold text-[var(--gold)]">
          {summary.average.toFixed(1)}
        </p>
        <div className="sm:mt-2">
          <RatingStars className="size-[18px]" value={summary.average} />
          <p className="m-0 mt-1.5 text-[12px] text-(--muted)">
            {summary.count} {summary.count === 1 ? 'review' : 'reviews'}
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center gap-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const width = summary.count === 0 ? 0 : (summary.distribution[star] / summary.count) * 100
          return (
            <div className="flex items-center gap-2.5" key={star}>
              <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-(--muted)">
                {star} star
              </span>
              <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[rgba(212,180,92,0.16)]">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,var(--gold),var(--gold-bright))]"
                  style={{ width: `${width}%` }}
                />
              </div>
              <span className="w-6 shrink-0 text-[11px] tabular-nums text-(--muted)">
                {summary.distribution[star]}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ServiceDetailModal({ service, reviews, reviewsStatus = 'ready', onClose }) {
  const navigate = useNavigate()
  const reviewsRef = useRef(null)
  const photos = useMemo(() => servicePhotos(service), [service])
  const summary = useMemo(() => summarizeReviews(reviews), [reviews])
  const description = service.description?.trim()
  const visibleReviews = reviewsStatus === 'ready' ? summary.reviews.slice(0, 3) : []

  function scrollToReviews() {
    reviewsRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  function visitStudio() {
    onClose?.()
    navigate('/visit')
  }

  return (
    <Dialog
      backdropClassName="bg-black/80 p-3 backdrop-blur-[4px] max-[760px]:p-0"
      labelledBy="service-modal-title"
      onClose={onClose}
      panelClassName="service-modal relative max-h-[92vh] w-[min(100%,1120px)] overflow-y-auto overscroll-contain rounded-[20px] border border-[rgba(212,180,92,0.42)] bg-[#11110f] shadow-[0_30px_120px_rgba(0,0,0,.72)] max-[760px]:h-[100dvh] max-[760px]:max-h-[100dvh] max-[760px]:w-full max-[760px]:rounded-none max-[760px]:border-0"
    >
      <button
        aria-label="Close service details"
        className="absolute top-3 right-3 z-20 grid size-11 cursor-pointer place-items-center rounded-full border border-[rgba(245,242,237,0.22)] bg-black/55 text-[#f5f2ed] backdrop-blur-md transition-colors hover:border-[var(--gold)] hover:text-[var(--gold-bright)]"
        onClick={onClose}
        type="button"
      >
        <svg aria-hidden="true" className="size-5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.7]" viewBox="0 0 24 24">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>

      <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="bg-[#0c0b09] p-3.5 sm:p-5 lg:p-6">
          <PhotoCarousel photos={photos} serviceName={service.name} />
        </div>

        <div className="flex min-w-0 flex-col p-5 pt-4 sm:p-6 lg:p-7 lg:pt-8">
          <p className="m-0 text-[11px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
            {service.categoryName || 'Salon service'}
          </p>
          <h2
            className="mt-2 mb-0 pr-10 font-[var(--serif)] text-[clamp(27px,2.4vw,38px)] leading-[1.08] font-semibold text-(--text)"
            id="service-modal-title"
          >
            {service.name}
          </h2>

          <button
            className="mt-3 flex w-fit cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left"
            onClick={scrollToReviews}
            type="button"
          >
            <RatingStars value={summary.average} />
            <span className="text-[13px] font-semibold text-[var(--gold)]">
              {reviewsStatus === 'loading'
                ? '…'
                : reviewsStatus === 'error'
                  ? '—'
                  : summary.count > 0
                    ? summary.average.toFixed(1)
                    : 'New'}
            </span>
            <span className="text-[12px] text-(--muted)">
              {reviewsStatus === 'loading'
                ? '· Loading reviews'
                : reviewsStatus === 'error'
                  ? '· Reviews unavailable'
                  : summary.count > 0
                    ? `· ${summary.count} ${summary.count === 1 ? 'review' : 'reviews'}`
                    : '· No reviews yet'}
            </span>
          </button>

          <div className="mt-5 rounded-[12px] border border-[rgba(212,180,92,0.22)] bg-[linear-gradient(120deg,rgba(212,180,92,0.11),rgba(212,180,92,0.03)_55%,transparent)] px-4 py-3.5">
            <p className="service-price m-0! text-[clamp(28px,2.8vw,38px)]!">{formatPeso(service.price)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-(--muted)">
              <span className="inline-flex items-center gap-1.5">
                <svg aria-hidden="true" className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M12 7.5V12l3 2" />
                </svg>
                {service.durationMinutes} minutes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg aria-hidden="true" className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24">
                  <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
                  <circle cx="12" cy="10" r="2" />
                </svg>
                {SALON_ADDRESS.value}
              </span>
            </div>
          </div>

          <div className="mt-5">
            <h3 className="m-0 text-[11px] font-semibold tracking-[0.16em] text-(--muted) uppercase">
              About this service
            </h3>
            <p className="service-description m-0 mt-2 max-h-[148px] overflow-y-auto pr-1 text-[14px] leading-[1.75] text-[#d5d0c8]">
              {description || 'More details for this service are available at the studio. Visit us and our team will walk you through the options.'}
            </p>
          </div>

          <dl className="mt-5 grid gap-0 border-t border-[rgba(212,180,92,0.16)] text-[13px]">
            <div className="flex items-start justify-between gap-4 border-b border-[rgba(212,180,92,0.16)] py-2.5">
              <dt className="m-0 text-(--muted)">Category</dt>
              <dd className="m-0 text-right font-medium text-(--text)">{service.categoryName || 'Salon service'}</dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-[rgba(212,180,92,0.16)] py-2.5">
              <dt className="m-0 text-(--muted)">Duration</dt>
              <dd className="m-0 text-right font-medium text-(--text)">{service.durationMinutes} minutes</dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-2.5">
              <dt className="m-0 text-(--muted)">Appointments</dt>
              <dd className="m-0 text-right font-medium text-(--text)">Visit the studio — no online booking</dd>
            </div>
          </dl>

          <button
            className="btn-pill mt-5 hidden min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 border border-[var(--gold)] bg-[var(--gold)] px-6 text-[13px] font-bold tracking-[0.08em] text-[#15120b] uppercase hover:bg-[var(--gold-bright)] lg:inline-flex"
            onClick={visitStudio}
            type="button"
          >
            <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
              <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
              <circle cx="12" cy="10" r="2" />
            </svg>
            Visit us now
          </button>
          <p className="m-0 mt-2 hidden text-center text-[11px] text-(--muted) lg:block">
            Opens the studio location and directions.
          </p>
        </div>
      </div>

      <section
        aria-labelledby="service-reviews-title"
        className="scroll-mt-2 border-t border-[rgba(212,180,92,0.22)] bg-[#0d0c0a] p-5 sm:p-6 lg:p-7"
        ref={reviewsRef}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[10px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
              Ratings &amp; reviews
            </p>
            <h3
              className="mt-1 mb-0 font-[var(--serif)] text-[25px] leading-tight font-semibold text-(--text)"
              id="service-reviews-title"
            >
              What customers say
            </h3>
          </div>
          <Link
            className="text-[12px] font-semibold tracking-[0.08em] text-[var(--gold)] uppercase underline-offset-4 hover:underline"
            onClick={onClose}
            to="/reviews"
          >
            All reviews
          </Link>
        </div>

        <div className="mt-5 rounded-[14px] border border-[rgba(212,180,92,0.2)] bg-[#13110e] p-4 sm:p-5">
          {reviewsStatus === 'loading' ? (
            <p className="m-0 text-[13px] text-(--muted)" role="status">
              Loading customer reviews…
            </p>
          ) : reviewsStatus === 'error' ? (
            <p className="m-0 text-[13px] text-(--muted)" role="status">
              Reviews are unavailable right now. Please try again shortly.
            </p>
          ) : (
            <ReviewBreakdown summary={summary} />
          )}
        </div>

        {reviewsStatus === 'ready' && visibleReviews.length > 0 ? (
          <ul className="m-0 mt-4 list-none divide-y divide-[rgba(212,180,92,0.14)] p-0">
            {visibleReviews.map((review) => (
              <li className="flex gap-3 py-4 first:pt-2 last:pb-0" key={review.id}>
                <CustomerInitials className="size-9 shrink-0 text-[13px]" name="Verified customer" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-[13px] font-semibold text-(--text)">Verified customer</span>
                    <RatingStars className="size-3" value={review.rating} />
                    {formatReviewDate(review.createdAt) && (
                      <span className="text-[11px] text-(--muted)">{formatReviewDate(review.createdAt)}</span>
                    )}
                  </div>
                  <p className="m-0 mt-1.5 text-[13px] leading-[1.7] text-[#d5d0c8]">
                    {review.comment || 'Rated this service without a written comment.'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : reviewsStatus === 'ready' ? (
          <div className="mt-4 rounded-[14px] border border-dashed border-[rgba(212,180,92,0.28)] px-5 py-7 text-center">
            <RatingStars className="size-4" value={0} />
            <p className="m-0 mt-2 text-[14px] font-semibold text-(--text)">No reviews for this service yet</p>
            <p className="m-0 mt-1 text-[12px] text-(--muted)">
              Customer reviews will appear here once this service has been reviewed.
            </p>
          </div>
        ) : null}
      </section>

      <div className="sticky bottom-0 z-10 border-t border-[rgba(212,180,92,0.24)] bg-[#0b0a08]/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[10px] tracking-[0.14em] text-(--muted) uppercase">Service price</p>
            <p className="service-price m-0! truncate text-[23px]!">{formatPeso(service.price)}</p>
          </div>
          <button
            className="btn-pill inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 border border-[var(--gold)] bg-[var(--gold)] px-5 text-[12px] font-bold tracking-[0.08em] text-[#15120b] uppercase hover:bg-[var(--gold-bright)]"
            onClick={visitStudio}
            type="button"
          >
            Visit us now
          </button>
        </div>
      </div>
    </Dialog>
  )
}

export default ServiceDetailModal
