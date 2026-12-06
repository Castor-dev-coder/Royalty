import CustomerInitials from './CustomerInitials.jsx'
import RatingStars from './RatingStars.jsx'
import ReviewPhotos from './ReviewPhotos.jsx'

function ReviewCard({ name, date, rating, category, text, photos = [], reviewerName }) {
  return (
    <article className="review-card">
      <div className="review-card__top">
        <div className="review-card__person">
          {/* Reviewers are customers: initials only, never a photo. */}
          <CustomerInitials className="review-card__initials" name={name} />
          <div className="review-card__identity">
            <p className="review-card__name">{name}</p>
            {date && <p className="review-card__date">{date}</p>}
          </div>
        </div>
        <div className="review-card__rating">
          <RatingStars className="size-3" value={rating} />
          <span>{Number(rating).toFixed(1)}</span>
        </div>
      </div>

      {category && <p className="review-card__service">{category}</p>}
      {text && <p className="review-card__text">{text}</p>}

      {photos.length > 0 && (
        <div className="review-card__photos">
          <ReviewPhotos photos={photos} reviewerName={reviewerName} />
        </div>
      )}
    </article>
  )
}

export default ReviewCard
