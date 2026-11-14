// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import Homepage from './Homepage.jsx'

vi.mock('../context/useAuth.jsx', () => ({
  useAuth: () => ({ user: null, openAuth: vi.fn() }),
}))

vi.mock('../lib/useOutage.js', () => ({
  useRecoveryTick: () => 0,
}))

vi.mock('../lib/api.js', () => ({
  fetchReviewList: vi.fn(() => Promise.resolve({ reviews: [] })),
  fetchServices: vi.fn(() => Promise.resolve({ services: [] })),
  categoryImage: vi.fn(() => ''),
}))

vi.mock('react-router-dom', () => ({
  Link: ({ children, ...props }) => <a {...props}>{children}</a>,
  useNavigate: () => vi.fn(),
}))

vi.mock('../components/ClientsGallery.jsx', () => ({ default: () => <div /> }))
vi.mock('../components/ReviewsCarousel.jsx', () => ({ default: () => <div /> }))
vi.mock('../components/ServiceCard.jsx', () => ({ default: () => <article /> }))

beforeEach(() => vi.clearAllMocks())
afterEach(() => cleanup())

describe('Homepage section markers', () => {
  it('does not render numbered section markers', () => {
    render(<Homepage />)

    expect(screen.getByText('WHAT WE DO')).toBeTruthy()
    expect(screen.queryByText('001.')).toBeNull()
    expect(screen.queryByText('002.')).toBeNull()
    expect(screen.queryByText('003.')).toBeNull()
    expect(screen.queryByText('004.')).toBeNull()
  })
})
