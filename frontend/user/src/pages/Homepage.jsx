import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ClientsGallery from '../components/ClientsGallery.jsx'
import EmptyState from '../components/EmptyState.jsx'
import OurStory from '../components/OurStory.jsx'
import ReviewsCarousel from '../components/ReviewsCarousel.jsx'
import ServiceCard from '../components/ServiceCard.jsx'
import Reveal from '../components/Reveal.jsx'
import SafeImage from '../components/SafeImage.jsx'
import { useRecoveryTick } from '../lib/useOutage.js'
import { fetchReviewList, fetchServices } from '../lib/api.js'
import { indexReviewsByService, reviewSummaryForService } from '../lib/reviewSummary.js'
import { servicePhotos } from '../lib/serviceGallery.js'
import { SALON_ADDRESS } from '../lib/salon.js'

// Brand assets (not data) — they live in /public/images.
const HERO_IMAGE = '/images/hero.jpg'
const STORY_IMAGE = '/images/about/our-story.jpeg'

function formatPeso(amount) {
  return `₱${Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 0 })}`
}

function formatReviewDate(iso) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

// A live, inhabited detail (the "face to face" reference keeps a personal,
// live touch on the page). Real browser time — nothing fabricated.
function StudioClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="studio-clock">
      <span aria-hidden="true" />
      Studio time · {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
    </span>
  )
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

function Homepage() {
  // Refetches the page's data whenever an outage recovers.
  const recoveryTick = useRecoveryTick()
  const navigate = useNavigate()
  const [services, setServices] = useState([])
  const [servicesStatus, setServicesStatus] = useState('loading') // loading | ready | empty
  const [reviews, setReviews] = useState([])
  const [reviewRows, setReviewRows] = useState([])
  const reviewIndex = useMemo(() => indexReviewsByService(reviewRows), [reviewRows])

  const openService = useCallback(
    (service) => navigate(`/services?service=${encodeURIComponent(service.id)}`),
    [navigate],
  )

  useEffect(() => {
    let stale = false
    // The catalogue is public (anonymous GET /services returns data), so
    // signed-out visitors browse it too; account pages handle their own gate.
    fetchServices().then(
      (data) => {
        if (stale) return
        const rows = (data?.services ?? []).filter((service) => service.isActive !== false)
        setServices(rows.slice(0, 6))
        setServicesStatus(rows.length > 0 ? 'ready' : 'empty')
      },
      () => {
        if (stale) return
        // Keep whatever is already on screen — the outage banner explains
        // staleness; only a page with nothing to show gets an empty state.
        setServicesStatus((current) => (current === 'ready' ? 'ready' : 'empty'))
      },
    )
    return () => {
      stale = true
    }
  }, [recoveryTick])

  useEffect(() => {
    let stale = false
    fetchReviewList({ page: 1, limit: 100 }).then(
      (data) => {
        if (stale) return
        const rows = data?.reviews ?? []
        setReviewRows(rows)
        setReviews(rows.slice(0, 6).map(toCardReview))
      },
      () => {
        // ReviewsCarousel renders its own empty state.
      },
    )
    return () => {
      stale = true
    }
  }, [recoveryTick])

  return (
    <main>
      <section className="editorial-hero" id="home">
        <SafeImage
          alt=""
          className="editorial-hero__image"
          src={HERO_IMAGE}
        />
        <div aria-hidden="true" className="editorial-hero__veil" />
        <Reveal as="div" className="editorial-hero__content">
          <p className="editorial-eyebrow">Caloocan City · Hair, Nails &amp; Beauty</p>
          <h1 className="editorial-hero__title">
            Royalty
            {' '}<em>Hair &amp; Nails</em>
          </h1>
          <p className="editorial-hero__body">
            Precision cuts, considered colour, and nails finished with care.
            A premium salon experience, made personal.
          </p>
          <div className="editorial-hero__actions">
            <Link className="btn-solid" to="/services">
              Explore the menu
            </Link>
            <Link className="btn-outline" to="/visit">
              Visit the studio
            </Link>
          </div>
        </Reveal>
        <div className="editorial-hero__meta">
          <span>{SALON_ADDRESS.short}</span>
          <StudioClock />
        </div>
      </section>

      <section className="surface-paper editorial-intro">
        <div className="section-shell editorial-intro__grid">
          <p className="editorial-eyebrow">The studio</p>
          <div>
            <h2 className="editorial-h2">
              Considered hair. Beautiful nails.
              {' '}<em>No rush.</em>
            </h2>
            <p className="editorial-lede">
              We bring out the best version of you — with precision cuts,
              considered colour, and nails finished with care. Every visit
              starts with a conversation, not a script.
            </p>
            <Link className="text-arrow-link" to="/about">
              Read our story
            </Link>
          </div>
        </div>
      </section>

      <section className="surface-paper editorial-section" id="services">
        <div className="section-shell">
          <Reveal as="header" className="editorial-section__header">
            <div className="editorial-section__header-copy">
              <p className="editorial-eyebrow">WHAT WE DO</p>
              <h2 className="editorial-h2">
                The service menu
                {' '}<em>for you.</em>
              </h2>
            </div>
            <div className="editorial-section__header-side">
              <Link className="text-arrow-link" to="/services">
                View all services
              </Link>
            </div>
          </Reveal>
          <Reveal className="editorial-services-grid">
            {servicesStatus === 'loading' &&
              [0, 1, 2, 3, 4, 5].map((row) => (
                <div className="service-card-skeleton" key={row} />
              ))}
            {servicesStatus === 'ready' &&
              services.map((service) => {
                const summary = reviewSummaryForService(reviewIndex, service)
                return (
                  <ServiceCard
                    category={service.categoryName}
                    description={service.description ?? ''}
                    duration={`${service.durationMinutes} MIN`}
                    image={servicePhotos(service)[0]}
                    key={service.id}
                    onOpen={() => openService(service)}
                    price={formatPeso(service.price)}
                    rating={summary.average}
                    reviewCount={summary.count}
                    title={service.name}
                  />
                )
              })}
            {servicesStatus === 'empty' && (
              <div className="col-span-full">
                <EmptyState
                  image="/images/empty-states/empty-search.svg"
                  message="Our services will appear here once they are published."
                  title="No services yet"
                />
              </div>
            )}
          </Reveal>
        </div>
      </section>

      <section className="editorial-section editorial-section--dark" id="reviews">
        <div aria-hidden="true" className="salon-lines" />
        <div className="section-shell">
          <Reveal as="header" className="editorial-section__header">
            <div className="editorial-section__header-copy">
              <p className="editorial-eyebrow">IN THEIR WORDS</p>
              <h2 className="editorial-h2">
                What our clients
                {' '}<em>say.</em>
              </h2>
            </div>
            <div className="editorial-section__header-side">
              <Link className="text-arrow-link" to="/reviews">
                View all reviews
              </Link>
            </div>
          </Reveal>
          <ReviewsCarousel reviews={reviews} />
        </div>
      </section>

      <section className="editorial-section editorial-section--dark editorial-section--flush" id="gallery">
        <div aria-hidden="true" className="salon-lines" />
        <div className="section-shell">
          <Reveal as="header" className="editorial-section__header">
            <div className="editorial-section__header-copy">
              <p className="editorial-eyebrow">OUR WORK</p>
              <h2 className="editorial-h2">
                Real clients,
                {' '}<em>real results.</em>
              </h2>
            </div>
            <div className="editorial-section__header-side">
              <Link className="text-arrow-link" to="/services">
                Explore the menu
              </Link>
            </div>
          </Reveal>
        </div>
        {/* Gallery marquee rows bleed past the content container to the
            section edges, so the component sits outside it. */}
        <ClientsGallery />
      </section>

      <OurStory image={STORY_IMAGE} />
    </main>
  )
}

export default Homepage
