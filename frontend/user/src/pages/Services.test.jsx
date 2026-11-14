// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { fetchServices } from '../lib/api.js'

vi.mock('../context/useAuth.jsx', () => ({
  useAuth: () => ({ user: null, openAuth: vi.fn() }),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock('../lib/useOutage.js', () => ({
  useRecoveryTick: () => 0,
}))

vi.mock('../lib/useAutoRefresh.js', () => ({
  useAutoRefresh: () => {},
}))

vi.mock('../lib/api.js', () => ({
  NOT_MODIFIED: Symbol.for('royalty.not-modified'),
  fetchMyAppointments: vi.fn(() => Promise.resolve({ appointments: [] })),
  fetchServices: vi.fn(() => new Promise(() => {})),
}))

vi.mock('../components/BookingFlow.jsx', () => ({ default: () => null }))
vi.mock('../components/CategoryFilter.jsx', () => ({ default: () => null }))
vi.mock('../components/EmptyState.jsx', () => ({ default: ({ title }) => <p>{title}</p> }))
vi.mock('../components/SearchBar.jsx', () => ({ default: () => null }))
vi.mock('../components/ServiceCard.jsx', () => ({ default: ({ title }) => <article>{title}</article> }))

import Services from './Services.jsx'

afterEach(() => cleanup())
beforeEach(() => vi.clearAllMocks())

describe('Services loading state', () => {
  it('centers each in-page loading placeholder within its grid track', () => {
    const { container } = render(<Services />)
    const loadingGrid = container.querySelector('[aria-live="polite"]')
    const loadingGroup = loadingGrid.firstElementChild
    const placeholders = [...loadingGroup.children]

    expect(loadingGroup.className).toContain('col-span-full')
    expect(loadingGroup.className).toContain('flex-wrap')
    expect(loadingGroup.className).toContain('justify-center')
    expect(placeholders).toHaveLength(3)
    placeholders.forEach((placeholder) => {
      expect(placeholder.className).toContain('w-[calc((100%-54px)/4)]')
      expect(placeholder.className).toContain('max-[1120px]:w-[calc((100%-36px)/3)]')
      expect(placeholder.className).toContain('max-[900px]:w-[calc((100%-18px)/2)]')
      expect(placeholder.className).toContain('max-[680px]:w-[calc((100%-12px)/2)]')
      expect(placeholder.className).toContain('max-[420px]:w-[calc((100%-10px)/2)]')
    })
  })
})

describe('Services data states', () => {
  it('renders the service cards once the catalogue loads', async () => {
    vi.mocked(fetchServices).mockResolvedValueOnce({
      services: [{ id: 's1', name: 'Haircut Deluxe', categoryName: 'Hair', price: 500, durationMinutes: 45, description: '' }],
    })
    render(<Services />)

    expect(await screen.findByText('Haircut Deluxe')).toBeTruthy()
    expect(document.querySelector('.animate-pulse')).toBeNull()
  })

  it('shows the empty state when the catalogue has no services', async () => {
    vi.mocked(fetchServices).mockResolvedValueOnce({ services: [] })
    render(<Services />)

    expect(await screen.findByText('No services yet')).toBeTruthy()
    expect(document.querySelector('.animate-pulse')).toBeNull()
  })
})
