// Turns the public review rows into per-service rating summaries. A review
// covers a whole appointment, so it counts once for every service on that
// visit. Service ids are preferred; the snapshotted service name is the
// fallback for older rows.
const EMPTY_DISTRIBUTION = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }

function ratingOf(review) {
  const value = Number(review?.overallRating ?? review?.rating)
  return Number.isFinite(value) ? value : null
}

function toDisplayReview(review) {
  return {
    id: review.id,
    customerName: review.customerName?.trim() || null,
    rating: ratingOf(review) ?? 0,
    comment: review.comment ?? '',
    createdAt: review.createdAt ?? null,
    photos: review.photos ?? [],
  }
}

export function indexReviewsByService(reviews = []) {
  const byService = new Map()

  for (const review of reviews) {
    const rating = ratingOf(review)
    if (rating === null) continue

    const services = review?.appointment?.services ?? (review?.service ? [{ serviceId: review.service.id, serviceName: review.service.name }] : [])
    const seen = new Set()

    for (const service of services) {
      const id = service?.serviceId ?? service?.id
      const name = service?.serviceName ?? service?.name
      const keys = []
      if (id) keys.push(String(id))
      if (name) keys.push(String(name).trim().toLowerCase())
      if (keys.length === 0 || keys.some((key) => seen.has(key))) continue

      keys.forEach((key) => seen.add(key))
      const entry = toDisplayReview(review)
      for (const key of keys) {
        const rows = byService.get(key) ?? []
        rows.push(entry)
        byService.set(key, rows)
      }
    }
  }

  return byService
}

export function reviewsForService(index, service) {
  if (!index || !service) return []
  return index.get(String(service.id)) ?? index.get(String(service.name).trim().toLowerCase()) ?? []
}

export function summarizeReviews(reviews = []) {
  const distribution = { ...EMPTY_DISTRIBUTION }
  let total = 0

  for (const review of reviews) {
    const value = ratingOf(review)
    if (value === null) continue
    const rating = Math.round(value)
    if (rating < 1 || rating > 5) continue
    distribution[rating] += 1
    total += value
  }

  const count = Object.values(distribution).reduce((sum, value) => sum + value, 0)

  if (count === 0) {
    return { count: 0, average: 0, distribution, reviews: [] }
  }

  return {
    count,
    average: Math.round((total / count) * 10) / 10,
    distribution,
    reviews,
  }
}

export function reviewSummaryForService(index, service) {
  return summarizeReviews(reviewsForService(index, service))
}
