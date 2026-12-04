// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import ServiceDetailModal from './ServiceDetailModal.jsx'

const SERVICE = {
  id: 's1',
  name: 'Gel Manicure',
  categoryName: 'Nails',
  price: 550,
  durationMinutes: 45,
  description: 'A clean, long-wear gel manicure with careful cuticle work.',
}

function review(id, rating, comment, createdAt) {
  return {
    id,
    overallRating: rating,
    comment,
    createdAt,
    appointment: { services: [{ serviceId: 's1', serviceName: 'Gel Manicure' }] },
  }
}

const REVIEWS = [
  review('r1', 5, 'Precise work and a lovely finish.', '2026-11-18T09:30:00.000Z'),
  review('r2', 4, 'Neat finish and very relaxing.', '2026-11-09T13:10:00.000Z'),
]

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="path">{location.pathname}</p>
}

function renderModal(props = {}) {
  const onClose = vi.fn()
  render(
    <MemoryRouter initialEntries={['/services']}>
      <ServiceDetailModal
        onClose={onClose}
        reviews={REVIEWS}
        service={SERVICE}
        {...props}
      />
      <LocationProbe />
    </MemoryRouter>,
  )
  return { onClose }
}

afterEach(() => cleanup())

describe('ServiceDetailModal', () => {
  it('walks the service photo carousel one photo at a time', () => {
    renderModal()

    expect(screen.getByRole('img', { name: 'Gel Manicure service photo 1' })).toBeTruthy()
    expect(screen.getByText('1 / 3')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Next service photo' }))

    expect(screen.getByRole('img', { name: 'Gel Manicure service photo 2' })).toBeTruthy()
    expect(screen.getByText('2 / 3')).toBeTruthy()
  })

  it('shows the aggregate rating and customer comments', () => {
    renderModal()

    expect(screen.getAllByText('4.5').length).toBeGreaterThan(0)
    expect(screen.getByText('2 reviews')).toBeTruthy()
    expect(screen.getByText('Precise work and a lovely finish.')).toBeTruthy()
    expect(screen.getByText('Neat finish and very relaxing.')).toBeTruthy()
  })

  it('links the review summary to the full public reviews page', () => {
    renderModal()

    expect(screen.getByRole('link', { name: 'All reviews' }).getAttribute('href')).toBe('/reviews')
  })

  it('keeps an honest empty state when the service has no reviews', () => {
    renderModal({ reviews: [] })

    expect(screen.getByText('No reviews for this service yet')).toBeTruthy()
  })

  it('sends the visitor to the studio location and closes the modal', () => {
    const { onClose } = renderModal()

    fireEvent.click(screen.getAllByRole('button', { name: 'Visit us now' })[0])

    expect(screen.getByTestId('path').textContent).toBe('/visit')
    expect(onClose).toHaveBeenCalled()
  })
})
