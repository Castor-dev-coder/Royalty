import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CategoryFilter from '../components/CategoryFilter.jsx'
import EmptyState from '../components/EmptyState.jsx'
import SearchBar from '../components/SearchBar.jsx'
import ServiceCard from '../components/ServiceCard.jsx'
import ServiceDetailModal from '../components/ServiceDetailModal.jsx'
import { useRecoveryTick } from '../lib/useOutage.js'
import { fetchReviewList, fetchServices } from '../lib/api.js'
import { servicePhotos } from '../lib/serviceGallery.js'
import { indexReviewsByService, reviewSummaryForService, reviewsForService } from '../lib/reviewSummary.js'

const ALL_SERVICES = 'All Services'

const SORTS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'rating', label: 'Top rated' },
  { id: 'price', label: 'Price: Low' },
]

function formatPeso(amount) {
  return `₱${Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 0 })}`
}

function Services() {
  // Refetches the public catalogue whenever an outage recovers.
  const recoveryTick = useRecoveryTick()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState(ALL_SERVICES)
  const [sort, setSort] = useState('recommended')
  const [services, setServices] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | empty
  const [reviews, setReviews] = useState([])
  const [reviewsStatus, setReviewsStatus] = useState('loading') // loading | ready | error
  const [reviewTotal, setReviewTotal] = useState(0)

  const loadServices = useCallback(
    () =>
      fetchServices().then(
        (data) => {
          // Suspended/archived services (isActive false in the back office)
          // never reach the customer menu, even if the API returns them.
          const rows = (data?.services ?? []).filter((service) => service.isActive !== false)
          setServices(rows)
          setStatus(rows.length > 0 ? 'ready' : 'empty')
          return true
        },
        () => {
          // Keep whatever is already on screen — the outage banner explains
          // staleness; only a page with nothing to show gets an empty state.
          setStatus((current) => (current === 'ready' ? 'ready' : 'empty'))
          return false
        },
      ),
    [],
  )

  const loadReviews = useCallback(
    () =>
      fetchReviewList({ page: 1, limit: 100 }).then(
        (data) => {
          setReviews(data?.reviews ?? [])
          setReviewTotal(data?.total ?? 0)
          setReviewsStatus('ready')
          return true
        },
        () => {
          setReviewsStatus('error')
          return false
        },
      ),
    [],
  )

  useEffect(() => {
    void loadServices()
  }, [loadServices, recoveryTick])

  useEffect(() => {
    void loadReviews()
  }, [loadReviews, recoveryTick])

  const categories = useMemo(() => {
    const names = [...new Set(services.map((service) => service.categoryName).filter(Boolean))]
    return [ALL_SERVICES, ...names]
  }, [services])

  const reviewIndex = useMemo(() => indexReviewsByService(reviews), [reviews])

  const summaries = useMemo(() => {
    const map = new Map()
    for (const service of services) {
      map.set(service.id, reviewSummaryForService(reviewIndex, service))
    }
    return map
  }, [reviewIndex, services])

  const visibleServices = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const rows = services.filter((service) => {
      const matchesCategory =
        activeCategory === ALL_SERVICES || service.categoryName === activeCategory
      const matchesQuery =
        !normalizedQuery ||
        `${service.name} ${service.description ?? ''} ${service.categoryName ?? ''}`
          .toLowerCase()
          .includes(normalizedQuery)

      return matchesCategory && matchesQuery
    })

    if (sort === 'price') {
      return [...rows].sort((a, b) => Number(a.price) - Number(b.price))
    }
    if (sort === 'rating') {
      return [...rows].sort((a, b) => {
        const ratingA = summaries.get(a.id)?.average ?? 0
        const ratingB = summaries.get(b.id)?.average ?? 0
        if (ratingB !== ratingA) return ratingB - ratingA
        return (summaries.get(b.id)?.count ?? 0) - (summaries.get(a.id)?.count ?? 0)
      })
    }
    return rows
  }, [activeCategory, query, services, sort, summaries])

  const selectedService = useMemo(
    () => services.find((service) => service.id === searchParams.get('service')) ?? null,
    [searchParams, services],
  )

  const openService = useCallback(
    (service) => {
      const next = new URLSearchParams(searchParams)
      next.set('service', service.id)
      setSearchParams(next)
    },
    [searchParams, setSearchParams],
  )

  const closeService = useCallback(() => {
    const next = new URLSearchParams(searchParams)
    next.delete('service')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const clearFilters = useCallback(() => {
    setQuery('')
    setActiveCategory(ALL_SERVICES)
    setSort('recommended')
  }, [])

  return (
    <main className="surface-paper services-page" id="home">
      <h1 className="sr-only">Salon services</h1>
      <section aria-label="Browse salon services" id="services">
        <div className="section-shell services-catalogue">
          <nav aria-label="Breadcrumb" className="services-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Services</span>
          </nav>

          <header className="services-hero">
            <div>
              <p className="editorial-eyebrow">Royalty studio · Caloocan City</p>
              <h2 className="editorial-display services-hero__title">
                The service
                {' '}<em>menu.</em>
              </h2>
              <p className="editorial-lede">
                Browse the menu, compare prices, and read what customers say.
                When you are ready, visit us at the studio — online booking is
                closed.
              </p>
            </div>
            <aside className="services-hero__aside">
              <ul>
                <li>
                  <span>{services.length}</span>
                  Services
                </li>
                <li>
                  <span>{reviewTotal}</span>
                  Customer reviews
                </li>
              </ul>
              <Link className="btn-ink" to="/visit">
                Plan your visit
              </Link>
            </aside>
          </header>

          <div className="catalogue-toolbar">
            <SearchBar
              label="Search services"
              onChange={setQuery}
              placeholder="Search services, categories..."
              value={query}
            />
            {categories.length > 1 && (
              <div
                aria-label="Filter services by category"
                className="catalogue-categories"
              >
                <CategoryFilter
                  activeCategory={activeCategory}
                  categories={categories}
                  onSelect={setActiveCategory}
                />
              </div>
            )}
          </div>

          <div className="catalogue-meta">
            <p aria-live="polite">
              {status === 'ready' ? (
                <>
                  Showing <span>{visibleServices.length}</span> of{' '}
                  {services.length} services
                </>
              ) : (
                'Loading services…'
              )}
            </p>
            <div aria-label="Sort services" className="catalogue-sort" role="group">
              <span className="catalogue-sort__label">Sort</span>
              {SORTS.map((option) => (
                <button
                  aria-pressed={sort === option.id}
                  className="catalogue-sort__button"
                  key={option.id}
                  onClick={() => setSort(option.id)}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div aria-live="polite" className="editorial-services-grid">
            {status === 'loading' &&
              [0, 1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
                <div className="service-card-skeleton" key={row} />
              ))}

            {status === 'ready' &&
              visibleServices.map((service) => {
                const summary = summaries.get(service.id)
                return (
                  <ServiceCard
                    category={service.categoryName}
                    description={service.description ?? ''}
                    duration={`${service.durationMinutes} MIN`}
                    image={servicePhotos(service)[0]}
                    key={service.id}
                    onOpen={() => openService(service)}
                    price={formatPeso(service.price)}
                    rating={summary?.average ?? 0}
                    reviewCount={summary?.count ?? 0}
                    title={service.name}
                  />
                )
              })}

            {status === 'empty' && (
              <div className="col-span-full">
                <EmptyState
                  image="/images/empty-states/empty-search.svg"
                  message="Our services will appear here once they are published."
                  title="No services yet"
                />
              </div>
            )}

            {status === 'ready' && visibleServices.length === 0 && (
              <div className="col-span-full">
                <EmptyState
                  actionLabel="Clear search"
                  image="/images/empty-states/empty-search.svg"
                  message="Try a different keyword or browse all of our services."
                  onAction={clearFilters}
                  title="No services match your search"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {selectedService && (
        <ServiceDetailModal
          onClose={closeService}
          reviews={reviewsForService(reviewIndex, selectedService)}
          reviewsStatus={reviewsStatus}
          service={selectedService}
        />
      )}
    </main>
  )
}

export default Services
