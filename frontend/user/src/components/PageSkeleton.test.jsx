// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { ServicesPageSkeleton } from './PageSkeleton.jsx'

describe('ServicesPageSkeleton', () => {
  it('uses the same marketplace grid as the services page', () => {
    const { container } = render(<ServicesPageSkeleton />)
    const skeletonCards = container.querySelectorAll('article')

    expect(skeletonCards).toHaveLength(8)
    skeletonCards.forEach((card) => {
      expect(card.className).toContain('rounded-[14px]')
      expect(card.querySelector('.aspect-square')).toBeTruthy()
    })
  })
})
