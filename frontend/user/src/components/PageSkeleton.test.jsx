// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { ServicesPageSkeleton } from './PageSkeleton.jsx'

describe('ServicesPageSkeleton', () => {
  it('centers each service card skeleton within its grid track', () => {
    const { container } = render(<ServicesPageSkeleton />)
    const skeletonCards = container.querySelectorAll('article')

    expect(skeletonCards).toHaveLength(6)
    skeletonCards.forEach((card) => {
      expect(card.className).toContain('max-w-[380px]')
      expect(card.className).toContain('justify-self-center')
    })
  })
})
