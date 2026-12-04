// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { fetchReviewList, fetchServices } from '../lib/api.js'

vi.mock('../lib/useOutage.js', () => ({
  useRecoveryTick: () => 0,
}))

vi.mock('../lib/api.js', () => ({
  fetchReviewList: vi.fn(() => Promise.resolve({ reviews: [], total: 0 })),
  fetchServices: vi.fn(() => new Promise(() => {})),
}))

vi.mock('../components/ServiceDetailModal.jsx', () => ({
  default: ({ service }) => <div data-testid="service-modal">{service.name}</div>,
}))

import Services from './Services.jsx'

const SERVICE = {
  id: 's1',
  name: 'Haircut Deluxe',
  categoryName: 'Hair',
  price: 500,
  durationMinutes: 45,
  description: 'A considered consultation followed by a precision cut.',
}

const REVIEW = {
  id: 'r1',
  overallRating: 5,
  comment: 'Lovely finish.',
  createdAt: '2026-11-01T09:00:00.000Z',
  appointment: { services: [{ serviceId: 's1', serviceName: 'Haircut Deluxe' }] },
}

function renderPage(entry = '/services') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Services />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(fetchReviewList).mockResolvedValue({ reviews: [], total: 0 })
})

afterEach(() => cleanup())

describe('Services catalogue', () => {
  it('renders service cards with the aggregate review rating', async () => {
    vi.mocked(fetchServices).mockResolvedValue({ services: [SERVICE] })
    vi.mocked(fetchReviewList).mockResolvedValue({ reviews: [REVIEW], total: 1 })

    renderPage()

    expect(await screen.findByText('Haircut Deluxe')).toBeTruthy()
    expect(screen.getByText('5.0 · 1 review')).toBeTruthy()
    expect(screen.getByText('₱500')).toBeTruthy()
  })

  it('opens the service detail modal from a card', async () => {
    vi.mocked(fetchServices).mockResolvedValue({ services: [SERVICE] })

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'View details for Haircut Deluxe' }))

    expect((await screen.findByTestId('service-modal')).textContent).toBe('Haircut Deluxe')
  })

  it('opens the modal directly from a shared service URL', async () => {
    vi.mocked(fetchServices).mockResolvedValue({ services: [SERVICE] })

    renderPage('/services?service=s1')

    expect((await screen.findByTestId('service-modal')).textContent).toBe('Haircut Deluxe')
  })

  it('shows the empty state when the catalogue has no services', async () => {
    vi.mocked(fetchServices).mockResolvedValue({ services: [] })

    renderPage()

    expect(await screen.findByText('No services yet')).toBeTruthy()
  })

  it('shows a clear action when filters match nothing', async () => {
    vi.mocked(fetchServices).mockResolvedValue({ services: [SERVICE] })

    renderPage()
    await screen.findByText('Haircut Deluxe')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'massage' } })

    expect(await screen.findByText('No services match your search')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeTruthy()
  })
})
