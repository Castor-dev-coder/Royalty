import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CategoryFilter from '../components/CategoryFilter.jsx'
import EmptyState from '../components/EmptyState.jsx'
import SearchBar from '../components/SearchBar.jsx'
import ServiceCard from '../components/ServiceCard.jsx'
import ServiceDetailModal from '../components/ServiceDetailModal.jsx'
import { ServiceCardSkeleton } from '../components/Skeleton.jsx'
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
          const rows = data?.services ?? []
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
    <main className="min-h-[calc(100vh-76px)] bg-black" id="home">
      <h1 className="sr-only">Salon services</h1>
      <section
        aria-label="Browse salon services"
        className="mx-auto w-[calc(100%-48px)] max-w-[1180px] py-7 pb-20 max-[600px]:w-[calc(100%-32px)] max-[680px]:py-5 max-[680px]:pb-[58px]"
        id="services"
      >
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-[11px] tracking-[0.1em] text-(--muted) uppercase">
          <Link className="text-(--muted) no-underline transition-colors hover:text-[var(--gold)]" to="/">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[var(--gold)]">Services</span>
        </nav>

        <header className="mb-5 flex flex-wrap items-end justify-between gap-4 max-[680px]:mb-4">
          <div className="min-w-0">
            <p className="m-0 text-[11px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
              Royalty studio · Caloocan City
            </p>
            <h2 className="mt-1.5 mb-0 font-[var(--serif)] text-[clamp(38px,4vw,56px)] leading-none font-semibold italic text-(--text)">
              Salon services
            </h2>
            <p className="m-0 mt-2.5 max-w-[580px] text-[13.5px] leading-relaxed text-(--muted)">
              Browse the menu, compare prices, and read what customers say. When you are ready,
              visit us at the studio — online booking is closed.
            </p>
          </div>
          <Link
            className="btn-pill inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--gold)] bg-[var(--gold)] px-5 text-[12px] font-bold tracking-[0.08em] text-[#15120b] uppercase no-underline hover:bg-[var(--gold-bright)] max-[680px]:w-full"
            to="/visit"
          >
            <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
              <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
              <circle cx="12" cy="10" r="2" />
            </svg>
            Visit us now
          </Link>
        </header>

        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border border-[rgba(212,180,92,0.22)] bg-[linear-gradient(120deg,rgba(212,180,92,0.08),rgba(212,180,92,0.02)_55%,transparent)] px-4 py-3 max-[680px]:gap-x-4 max-[680px]:px-3">
          <span className="text-[11px] font-semibold tracking-[0.12em] text-[#e9e3d8] uppercase">
            {services.length} services
          </span>
          <span className="h-3.5 w-px bg-[rgba(212,180,92,0.35)]" aria-hidden="true" />
          <span className="text-[11px] font-semibold tracking-[0.12em] text-[#e9e3d8] uppercase">
            {reviewTotal} customer {reviewTotal === 1 ? 'review' : 'reviews'}
          </span>
          <span className="h-3.5 w-px bg-[rgba(212,180,92,0.35)] max-[480px]:hidden" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--gold)] uppercase max-[480px]:w-full">
            <svg aria-hidden="true" className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.7]" viewBox="0 0 24 24">
              <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
              <circle cx="12" cy="10" r="2" />
            </svg>
            No online booking — visit the studio
          </span>
        </div>

        <div className="mb-5 rounded-[16px] border border-[rgba(212,180,92,0.28)] bg-(--surface) p-3 max-[680px]:p-2.5">
          <SearchBar onChange={setQuery} placeholder="Search services, categories..." value={query} label="Search services" />
          {categories.length > 1 && (
            <div className="mt-3 border-t border-[rgba(212,180,92,0.14)] pt-3" aria-label="Filter services by category">
              <CategoryFilter
                activeCategory={activeCategory}
                categories={categories}
                onSelect={setActiveCategory}
              />
            </div>
          )}
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-0.5">
          <p aria-live="polite" className="m-0 text-[12px] text-(--muted)">
            {status === 'ready' ? (
              <>
                Showing <span className="font-semibold text-(--text)">{visibleServices.length}</span> of{' '}
                {services.length} services
              </>
            ) : (
              'Loading services…'
            )}
          </p>
          <div aria-label="Sort services" className="flex items-center gap-1.5" role="group">
            {SORTS.map((option) => (
              <button
                aria-pressed={sort === option.id}
                className={`min-h-[34px] cursor-pointer rounded-full border px-3 text-[10.5px] font-semibold tracking-[0.06em] uppercase transition-colors ${
                  sort === option.id
                    ? 'border-[var(--gold)] bg-[var(--gold)] text-[#15120b]'
                    : 'border-[rgba(212,180,92,0.3)] bg-transparent text-(--muted) hover:border-[rgba(212,180,92,0.65)] hover:text-[var(--gold)]'
                }`}
                key={option.id}
                onClick={() => setSort(option.id)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div
          aria-live="polite"
          className="grid grid-cols-4 gap-[14px] max-[1050px]:grid-cols-3 max-[840px]:grid-cols-2 max-[680px]:gap-2.5 max-[420px]:gap-2"
        >
          {status === 'loading' &&
            [0, 1, 2, 3, 4, 5, 6, 7].map((row) => <ServiceCardSkeleton key={row} />)}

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
