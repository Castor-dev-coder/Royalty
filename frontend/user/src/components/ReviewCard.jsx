import CustomerInitials from './CustomerInitials.jsx'
import RatingStars from './RatingStars.jsx'
import ReviewPhotos from './ReviewPhotos.jsx'

function ReviewCard({ name, date, rating, category, text, photos = [], reviewerName }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-(--line) bg-(--review-panel) shadow-[0_0_0_1px_rgba(212,180,92,0.06)]">
      {photos.length > 0 && (
      <div className="border-b border-[rgba(212,180,92,0.2)] p-2.5">
        <ReviewPhotos photos={photos} reviewerName={reviewerName} />
      </div>
      )}

      <div className="p-[18px_18px_16px]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Reviewers are customers: initials only, never a photo. */}
            <CustomerInitials className="size-11 text-base" name={name} />
            <div>
              <div className="text-lg font-semibold text-(--text)">{name}</div>
              {date && (
                <div className="mt-1 text-[13px] uppercase tracking-[0.06em] text-(--muted)">{date}</div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <RatingStars value={rating} />
            <span className="text-[15px] font-semibold text-(--gold)">{Number(rating).toFixed(1)}</span>
          </div>
        </div>

        {category && (
          <div className="mt-4.5 inline-flex rounded-full border border-(--gold) bg-[rgba(212,180,92,0.08)] px-3 py-1.5 text-[13px] font-semibold uppercase tracking-[0.08em] text-(--gold)">
            {category}
          </div>
        )}

        <p className="mt-4 text-[16px] leading-[1.75] text-[#d5d0c8]">{text}</p>
      </div>
    </article>
  )
}

export default ReviewCard