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
      className="service-card service-card--editorial group"
      onClick={onOpen}
      type="button"
    >
      <span className="service-card__image-frame">
        <SafeImage
          alt={`${title} service`}
          className="absolute inset-0 block size-full object-cover"
          src={image}
        />
        {category && (
          <span className="service-card__category">{category}</span>
        )}
      </span>

      <span className="service-card__body">
        <span className="service-card__topline">
          <span className="service-card__title">{title}</span>
          <span className="service-card__price">{price}</span>
        </span>

        <span className="service-card__meta">
          <span>{duration}</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>Studio service</span>
        </span>

        <span className="service-card__review">
          {hasReviews ? (
            <>
              <RatingStars className="size-3" value={rating} />
              <span>
                {rating.toFixed(1)} · {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
              </span>
            </>
          ) : (
            <span className="service-card__new">New</span>
          )}
        </span>

        <span className="service-card__description">
          {description || 'Salon service at Royalty Hair & Nails Studio.'}
        </span>

        <span className="service-card__cta">
          View details
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </span>
    </button>
  )
}

export default ServiceCard
