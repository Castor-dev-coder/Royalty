import { describe, expect, it } from 'vitest'
import {
  indexReviewsByService,
  reviewSummaryForService,
  reviewsForService,
  summarizeReviews,
} from './reviewSummary.js'

function review(id, rating, services, extra = {}) {
  return {
    id,
    overallRating: rating,
    comment: '',
    createdAt: '2026-11-01T09:00:00.000Z',
    appointment: { services },
    ...extra,
  }
}

describe('reviewSummary', () => {
  it('indexes a review under every service on the appointment', () => {
    const index = indexReviewsByService([
      review('r1', 5, [
        { serviceId: 's1', serviceName: 'Haircut' },
        { serviceId: 's2', serviceName: 'Manicure' },
      ]),
    ])

    expect(reviewsForService(index, { id: 's1', name: 'Haircut' })).toHaveLength(1)
    expect(reviewsForService(index, { id: 's2', name: 'Manicure' })).toHaveLength(1)
  })

  it('falls back to the snapshotted service name for older rows', () => {
    const index = indexReviewsByService([
      review('r1', 4, [{ serviceName: 'Haircut Deluxe' }]),
    ])

    expect(reviewsForService(index, { id: 's9', name: 'Haircut Deluxe' })).toHaveLength(1)
  })

  it('computes the average and star distribution', () => {
    const summary = summarizeReviews([
      review('r1', 5, []),
      review('r2', 4, []),
      review('r3', 4, []),
    ])

    expect(summary.count).toBe(3)
    expect(summary.average).toBe(4.3)
    expect(summary.distribution).toEqual({ 5: 1, 4: 2, 3: 0, 2: 0, 1: 0 })
  })

  it('returns an honest empty summary when there are no reviews', () => {
    const summary = summarizeReviews([])

    expect(summary.count).toBe(0)
    expect(summary.average).toBe(0)
  })

  it('summarizes one service through the index', () => {
    const index = indexReviewsByService([
      review('r1', 5, [{ serviceId: 's1', serviceName: 'Haircut' }]),
      review('r2', 3, [{ serviceId: 's2', serviceName: 'Manicure' }]),
    ])

    const summary = reviewSummaryForService(index, { id: 's1', name: 'Haircut' })
    expect(summary.count).toBe(1)
    expect(summary.average).toBe(5)
  })
})
