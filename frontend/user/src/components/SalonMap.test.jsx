// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import SalonMap from './SalonMap.jsx'

afterEach(() => {
  cleanup()
})

describe('SalonMap', () => {
  it('renders an accessible inline map and directions link', () => {
    render(<SalonMap />)

    const map = screen.getByRole('img', { name: /Illustrated map to Royalty Hair and Nails Studio/i })
    expect(map.tagName.toLowerCase()).toBe('svg')
    expect(screen.getByText(/35 Rainbow Ave, Barangay 171, Caloocan, Metro Manila/i)).toBeTruthy()
    expect(screen.getByText(/Illustrated guide/i)).toBeTruthy()
    expect(screen.getByText('RAINBOW AVE')).toBeTruthy()
    expect(screen.getByText('MAKILING ST')).toBeTruthy()
    expect(screen.queryByText('MABINI ST')).toBeNull()

    const directions = screen.getByRole('link', { name: /Open in Google Maps/i })
    expect(directions.getAttribute('target')).toBe('_blank')
    expect(directions.getAttribute('href')).toContain('google.com/maps/search')
  })
})
