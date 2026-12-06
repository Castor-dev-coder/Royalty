import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'
import Pagination from '../components/Pagination.jsx'
import ReviewCard from '../components/ReviewCard.jsx'
import ReviewRatingDistribution from '../components/ReviewRatingDistribution.jsx'
import { useRecoveryTick } from '../lib/useOutage.js'
import { fetchReviewList } from '../lib/api.js'

const PAGE_SIZE = 3

function formatReviewDate(iso) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

// GET /reviews rows -> ReviewCard props. The name comes from the review
// itself (typed by the shop for shop-side reviews, or the customer's
// profile name); the neutral label is only the fallback when a review
// carries no name at all.
function toCardReview(row) {
  return {
    id: row.id,
    name: row.customerName?.trim() || 'Verified customer',
    date: formatReviewDate(row.createdAt),
    rating: row.overallRating ?? row.rating,
    category: row.appointment?.services?.[0]?.serviceName ?? row.service?.name ?? '',
    text: row.comment ?? '',
    photos: row.photos ?? [],
  }
}

function Reviews() {
  // Refetches the page's data whenever an outage recovers.
  const recoveryTick = useRecoveryTick()
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [ratingCounts, setRatingCounts] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let stale = false
    fetchReviewList({ page, limit: PAGE_SIZE }).then(
      (data) => {
        if (stale) return
        setRows((data?.reviews ?? []).map(toCardReview))
        setTotal(data?.total ?? 0)
        setRatingCounts(data?.ratingCounts ?? null)
        setLoading(false)
      },
      () => {
        if (stale) return
        // Keep rows already on screen; the outage banner explains staleness.
        setLoading(false)
      },
    )
    return () => {
      stale = true
    }
  }, [page, recoveryTick])

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <main className="surface-paper reviews-page">
      <section
        aria-label="Customer reviews and ratings"
        className="section-shell reviews-catalogue"
        id="reviews"
      >
        <nav aria-label="Breadcrumb" className="paper-breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Reviews</span>
        </nav>

        <header className="reviews-hero">
          <div>
            <p className="editorial-eyebrow">IN THEIR WORDS</p>
            <h1 className="editorial-display reviews-hero__title">
              What our clients
              {' '}
              <em>say.</em>
            </h1>
          </div>
          <p className="editorial-lede reviews-hero__lede">
            Read what customers have shared about their visits, then explore
            the menu or plan your own.
          </p>
        </header>

        {/* No aggregate-summary endpoint exists yet (FE gap), so the summary
            and distribution are aggregated from the review rows actually
            loaded: real rows only, labelled with their scope ("based on N
            loaded reviews") instead of pretending to cover every review. */}
        <div className="reviews-overview">
          <section aria-label="Rating summary" className="reviews-summary">
            <p className="editorial-eyebrow">Rating summary</p>
            <ReviewRatingDistribution
              ratingCounts={ratingCounts}
              reviews={rows}
              totalCount={total}
            />
            {loading && rows.length === 0 && (
              <p className="reviews-summary__status" role="status">
                Loading rating details…
              </p>
            )}
            {!loading && rows.length === 0 && (
              <p className="reviews-summary__status" role="status">
                No reviews have been shared yet.
              </p>
            )}
          </section>

          <aside className="reviews-visit">
            <p className="editorial-eyebrow">Visit the studio</p>
            <h2 className="editorial-h3">Visit us in Caloocan.</h2>
            <p className="editorial-body">
              Online booking is closed. Browse the service menu, then visit us
              at the studio — we will help you choose the right service.
            </p>
            <Link className="btn-solid" to="/visit">
              Plan your visit
            </Link>
          </aside>
        </div>

        {loading ? (
          <div className="reviews-grid reviews-grid--loading" aria-hidden="true">
            {[0, 1, 2].map((row) => (
              <div className="review-card-skeleton" key={row} />
            ))}
          </div>
        ) : rows.length > 0 ? (
          <>
            <div className="reviews-list__meta">
              <p aria-live="polite">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, total)} of {total} reviews
              </p>
            </div>
            <div className="reviews-grid">
              {rows.map((review) => (
                <ReviewCard
                  category={review.category}
                  date={review.date}
                  key={review.id}
                  name={review.name}
                  photos={review.photos}
                  rating={review.rating}
                  text={review.text}
                />
              ))}
            </div>
            <Pagination
              onChange={(next) => {
                setLoading(true)
                setPage(next)
              }}
              page={page}
              pageCount={pageCount}
              totalItems={total}
            />
          </>
        ) : (
          <div className="reviews-empty">
            <EmptyState
              image="/images/empty-states/empty-reviews.svg"
              message="Once clients share their experiences, the reviews will appear here."
              title="No reviews yet"
            />
          </div>
        )}
      </section>
    </main>
  )
}

export default Reviews
