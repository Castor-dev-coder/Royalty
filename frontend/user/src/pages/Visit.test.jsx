// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Visit from './Visit.jsx'

afterEach(() => {
  cleanup()
})

describe('Visit & contact', () => {
  it('shows the illustrated map, full address, and team contact routes', () => {
    const { container } = render(
      <MemoryRouter>
        <Visit />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('img', { name: /Illustrated map to Royalty Hair and Nails Studio/i }),
    ).toBeTruthy()
    expect(screen.getAllByText(/35 Rainbow Ave, Barangay 171/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Caloocan, Metro Manila/).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Talk to our team' })).toBeTruthy()
    expect(container.querySelector('#contact-team')).toBeTruthy()

    const frontDesk = screen.getByRole('link', { name: /Email the front desk/i })
    expect(frontDesk.getAttribute('href')).toContain('mailto:royaltysalon@gmail.com')
  })
})
