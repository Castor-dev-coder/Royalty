// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import ServiceCard from './ServiceCard.jsx'

afterEach(() => cleanup())

function renderCard(props = {}) {
  const onOpen = vi.fn()
  render(
    <ServiceCard
      category="Hair"
      description="A considered consultation followed by a precision cut."
      duration="45 MIN"
      image="/images/x.jpg"
      onOpen={onOpen}
      price="₱500"
      rating={4.6}
      reviewCount={12}
      title="Haircut Deluxe"
      {...props}
    />,
  )
  return { onOpen }
}

describe('ServiceCard', () => {
  it('renders the marketplace details as one accessible button', () => {
    renderCard()

    const card = screen.getByRole('button', { name: 'View details for Haircut Deluxe' })
    expect(card.tagName).toBe('BUTTON')
    expect(screen.getByText('Haircut Deluxe')).toBeTruthy()
    expect(screen.getByText('₱500')).toBeTruthy()
    expect(screen.getByText('45 MIN')).toBeTruthy()
    expect(screen.getByText('4.6 · 12 reviews')).toBeTruthy()
    expect(screen.getByLabelText('4.6 out of 5 stars')).toBeTruthy()
  })

  it('opens the detail view when the card is activated', () => {
    const { onOpen } = renderCard()

    fireEvent.click(screen.getByRole('button', { name: 'View details for Haircut Deluxe' }))
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('marks a service without reviews as new instead of inventing a rating', () => {
    renderCard({ rating: 0, reviewCount: 0 })

    expect(screen.getByText('New')).toBeTruthy()
    expect(screen.queryByText(/0\.0/)).toBeNull()
  })
})
