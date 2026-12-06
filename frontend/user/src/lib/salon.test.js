import { describe, expect, it } from 'vitest'
import {
  SALON_ADDRESS,
  SALON_MAP_URL,
  contactTeamHref,
} from './salon.js'

describe('salon contact details', () => {
  it('publishes the full studio address and exact map query', () => {
    expect(SALON_ADDRESS.line1).toBe('0001 A. Walnut St., Rainbow Village 5, Bagumbong')
    expect(SALON_ADDRESS.line2).toBe('Barangay 171, Caloocan City 1400, Metro Manila')
    expect(SALON_ADDRESS.value).toContain('A. Walnut St.')
    expect(SALON_MAP_URL).toContain('google.com/maps/search')
    expect(decodeURIComponent(SALON_MAP_URL)).toContain(
      'Royalty Hair and Nails Studio, 0001 A. Walnut St., Rainbow Village 5, Bagumbong, Barangay 171, Caloocan City 1400, Metro Manila',
    )
  })

  it('routes a team contact through the front desk email', () => {
    const href = contactTeamHref('Maria Santos', 'Senior Stylist')
    const decoded = decodeURIComponent(href)

    expect(decoded).toMatch(/^mailto:royaltysalon@gmail\.com\?/)
    expect(decoded).toContain('subject=Message for Maria Santos (Senior Stylist)')
    expect(decoded).toContain("I'd like to get in touch with Maria Santos (Senior Stylist).")
    expect(decoded).not.toContain('maria@example.com')
  })

  it('falls back to a general front-desk message', () => {
    const decoded = decodeURIComponent(contactTeamHref())
    expect(decoded).toContain('subject=Message for the Royalty team')
    expect(decoded).toContain("I'd like to get in touch with the Royalty team.")
  })
})
