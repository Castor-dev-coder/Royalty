// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { fetchReviewList, fetchServices } from '../lib/api.js'
import Homepage from './Homepage.jsx'

vi.mock('../lib/useOutage.js', () => ({
  useRecoveryTick: () => 0,
}))

vi.mock('../lib/api.js', () => ({
  fetchReviewList: vi.fn(() => Promise.resolve({ reviews: [] })),
  fetchServices: vi.fn(() => Promise.resolve({ services: [] })),
}))

vi.mock('react-router-dom', () => ({
  Link: ({ children, ...props }) => <a {...props}>{children}</a>,
  useNavigate: () => vi.fn(),
}))

vi.mock('../components/ClientsGallery.jsx', () => ({ default: () => <div /> }))
vi.mock('../components/ReviewsCarousel.jsx', () => ({ default: () => <div /> }))
vi.mock('../components/ServiceCard.jsx', () => ({
  default: ({ title, rating, reviewCount }) => (
    <article data-rating={rating} data-review-count={reviewCount}>
      {title}
    </article>
  ),
}))

beforeEach(() => vi.clearAllMocks())
afterEach(() => cleanup())

describe('Homepage', () => {
  it('does not render numbered section markers', () => {
    render(<Homepage />)

    expect(screen.getByText('WHAT WE DO')).toBeTruthy()
    expect(screen.queryByText('001.')).toBeNull()
    expect(screen.queryByText('002.')).toBeNull()
    expect(screen.queryByText('003.')).toBeNull()
    expect(screen.queryByText('004.')).toBeNull()
  })

  it('shows each service card with its real review summary', async () => {
    vi.mocked(fetchServices).mockResolvedValue({
      services: [
        {
          id: 's1',
          name: 'Haircut Deluxe',
          categoryName: 'Hair Cutting',
          price: 500,
          durationMinutes: 45,
          description: 'A precision cut.',
        },
      ],
    })
    vi.mocked(fetchReviewList).mockResolvedValue({
      reviews: [
        {
          id: 'r1',
          overallRating: 5,
          createdAt: '2026-11-01T09:00:00.000Z',
          appointment: { services: [{ serviceId: 's1', serviceName: 'Haircut Deluxe' }] },
        },
      ],
    })

    render(<Homepage />)

    const card = (await screen.findByText('Haircut Deluxe')).closest('article')
    expect(card.getAttribute('data-rating')).toBe('5')
    expect(card.getAttribute('data-review-count')).toBe('1')
  })
})
