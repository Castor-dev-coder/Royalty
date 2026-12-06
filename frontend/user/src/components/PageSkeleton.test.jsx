// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ServicesPageSkeleton } from './PageSkeleton.jsx'

describe('ServicesPageSkeleton', () => {
  it('mirrors the editorial services page on the paper surface', () => {
    const { container } = render(<ServicesPageSkeleton />)

    expect(screen.getByRole('status').textContent).toBe('Loading services')
    expect(container.querySelector('.surface-paper.services-page')).toBeTruthy()
    expect(container.querySelectorAll('.service-card-skeleton')).toHaveLength(6)
  })
})
