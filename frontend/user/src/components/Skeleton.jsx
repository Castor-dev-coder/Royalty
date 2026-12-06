// Reusable loading skeletons. The blocks are decorative (`aria-hidden`) —
// callers provide one accessible status line (see PageSkeleton.jsx).
// Shapes mirror the current editorial cards: borderless image block with
// text lines below (services), hairline-topped person/text rows (reviews).

function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`skeleton-shimmer ${className}`} />
}

// Matches ServiceCard.jsx: editorial image frame, title/price row, meta,
// rating row, description lines, CTA.
function ServiceCardSkeleton() {
  return (
    <article aria-hidden="true" className="service-card service-card--editorial">
      <div className="service-card-skeleton" />
      <div className="service-card__body">
        <div className="service-card__topline">
          <Skeleton className="mt-1 h-6 w-3/5" />
          <Skeleton className="mt-1 h-4 w-12" />
        </div>
        <Skeleton className="mt-3 h-3 w-1/2" />
        <Skeleton className="mt-2 h-3 w-2/5" />
        <div className="mt-4 flex flex-col gap-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
        <Skeleton className="mt-4 h-3 w-24" />
      </div>
    </article>
  )
}

// Matches ReviewCard.jsx: hairline top, initials+name/date row, rating,
// service label, text lines, photo strip.
function ReviewCardSkeleton() {
  return (
    <article aria-hidden="true" className="review-card">
      <div className="review-card__top">
        <div className="review-card__person">
          <Skeleton className="review-card__initials rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <Skeleton className="h-3 w-16" />
      </div>
      <Skeleton className="mt-5 h-3 w-24" />
      <div className="mt-3 flex flex-col gap-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-11/12" />
        <Skeleton className="h-3 w-3/5" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Skeleton className="aspect-square w-full" />
        <Skeleton className="aspect-square w-full" />
        <Skeleton className="aspect-square w-full" />
      </div>
    </article>
  )
}

export { Skeleton, ServiceCardSkeleton, ReviewCardSkeleton }
export default Skeleton
