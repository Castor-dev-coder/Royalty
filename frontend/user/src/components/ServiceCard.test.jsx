// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import ServiceCard from './ServiceCard.jsx'

afterEach(() => cleanup())

function renderCard() {
  const { container } = render(
    <ServiceCard
      description="A long considered consultation followed by a precision cut."
      duration="45 MIN"
      image="/images/x.jpg"
      onBook={() => {}}
      price="₱500"
      title="Haircut Deluxe"
    />,
  )
  return {
    card: container.querySelector('article'),
    description: container.querySelector('.service-description'),
  }
}

describe('ServiceCard description', () => {
  it('keeps the card at a fixed height on phones so long text scrolls inside the description', () => {
    const { card, description } = renderCard()

    expect(card.className).toContain('max-[680px]:h-[400px]')
    expect(description.className).toContain('overflow-y-auto')
    expect(description.className).toContain('max-[680px]:flex-1')
    expect(description.className).toContain('max-[680px]:min-h-0')
  })

  it('keeps a scrollable description area on desktop', () => {
    const { description } = renderCard()

    expect(description.className).toContain('h-[86px]')
    expect(description.className).toContain('overflow-y-auto')
    expect(description.getAttribute('tabindex')).toBe('0')
  })
})
