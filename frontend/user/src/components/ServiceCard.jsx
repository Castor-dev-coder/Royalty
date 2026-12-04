import RatingStars from './RatingStars.jsx'
import SafeImage from './SafeImage.jsx'

function ServiceCard({
  image,
  title,
  price,
  description,
  duration,
  category,
  rating = 0,
  reviewCount = 0,
  onOpen,
}) {
  const hasReviews = reviewCount > 0

  return (
    <button
      aria-label={`View details for ${title}`}
      className="service-card market-card group flex w-full cursor-pointer flex-col overflow-hidden border border-[rgba(212,180,92,0.4)] bg-(--card) p-0 text-left"
      onClick={onOpen}
      type="button"
    >
      <span className="relative block aspect-square w-full shrink-0 overflow-hidden bg-[linear-gradient(135deg,#29241a,#151515_55%,#2b2518)]">
        <SafeImage
          alt={`${title} service`}
          className="absolute inset-0 block size-full object-cover transition-transform duration-[350ms] group-hover:scale-[1.05]"
          src={image}
        />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-[rgba(245,242,237,0.24)] bg-black/55 px-2 py-[3px] text-[8.5px] font-semibold tracking-[0.12em] text-[#f5f2ed] uppercase backdrop-blur-sm">
          <span className="size-1 rounded-full bg-[var(--gold-bright)]" aria-hidden="true" />
          Studio
        </span>
        {category && (
          <span className="absolute right-2 bottom-2 max-w-[calc(100%-16px)] truncate rounded-full bg-black/60 px-2 py-[3px] text-[8.5px] font-medium tracking-[0.08em] text-[#e9e3d8] uppercase backdrop-blur-sm">
            {category}
          </span>
        )}
      </span>

      <span className="flex min-h-0 flex-1 flex-col p-3 max-[680px]:p-2.5">
        <span className="line-clamp-2 min-h-[2.5em] text-[14.5px] leading-[1.25] font-medium text-(--text) max-[680px]:min-h-[2.6em] max-[680px]:text-[12.5px]">
          {title}
        </span>

        <span className="mt-1.5 flex min-h-[16px] items-center gap-1.5">
          {hasReviews ? (
            <>
              <RatingStars className="size-3" value={rating} />
              <span className="truncate text-[11px] text-(--muted) max-[680px]:text-[10px]">
                {rating.toFixed(1)} · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
              </span>
            </>
          ) : (
            <span className="rounded-full border border-[rgba(212,180,92,0.35)] px-1.5 py-[1px] text-[9px] font-semibold tracking-[0.08em] text-[var(--gold)] uppercase">
              New
            </span>
          )}
        </span>

        <span className="mt-1 line-clamp-2 text-[11.5px] leading-[1.45] text-[#a9a49b] max-[680px]:hidden">
          {description || 'Salon service at Royalty Hair & Nails Studio.'}
        </span>

        <span className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <span className="service-price m-0! text-[clamp(19px,1.8vw,24px)]!">{price}</span>
          <span className="flex shrink-0 flex-col items-end gap-1 text-[9.5px] font-medium tracking-[0.08em] text-(--muted) uppercase max-[680px]:text-[8.5px]">
            {duration}
            <span className="inline-flex items-center gap-1 text-[var(--gold)]">
              View
              <svg aria-hidden="true" className="size-3 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
          </span>
        </span>
      </span>
    </button>
  )
}

export default ServiceCard
