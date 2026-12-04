// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import About from './About.jsx'
import { invalidatePublicCache } from '../lib/api.js'
import { resetOutageState } from '../lib/outage.js'

function jsonResponse(status, body = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function stubTeam(body, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input) => {
      expect(String(input)).toContain('/staff/team')
      return jsonResponse(status, body)
    }),
  )
}

beforeEach(() => {
  vi.unstubAllGlobals()
  invalidatePublicCache()
  resetOutageState()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('About — Meet Our Team', () => {
  it('renders members with front-desk contact links but never personal details', async () => {
    stubTeam({
      data: {
        staff: [
          {
            id: 's1',
            firstName: 'Maria',
            lastName: 'Santos',
            photoUrl: null,
            position: 'Senior Stylist',
            bio: 'Twelve years behind the chair.',
            specialties: [{ id: 'c1', name: 'Balayage' }, { id: 'c2', name: 'Updos' }],
            coveredRoles: ['HAIR', 'NAILS'],
            email: 'maria@example.com',
            phone: '+63 917 555 0101',
          },
          {
            id: 's2',
            firstName: 'Jo',
            lastName: 'Cruz',
            photoUrl: '/images/team/jo.jpg',
            position: null,
            bio: null,
            specialties: [],
            coveredRoles: [],
          },
        ],
      },
    })
    render(<About />)
    await waitFor(() => expect(screen.getByText('Maria Santos')).toBeTruthy())
    expect(screen.getByText('MS')).toBeTruthy()
    expect(screen.getByText('Senior Stylist')).toBeTruthy()
    expect(
      screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === 'Balayage / Updos'),
    ).toBeTruthy()
    expect(screen.getByText(/Covers HAIR · NAILS/)).toBeTruthy()
    expect(screen.getByText('Twelve years behind the chair.')).toBeTruthy()
    expect(screen.queryByText(/@/)).toBeNull()
    expect(screen.queryByText(/917/)).toBeNull()
    expect(screen.getByAltText('Jo Cruz')).toBeTruthy()

    const mariaContact = screen.getByRole('link', {
      name: /Email the studio about Maria Santos/i,
    })
    const mariaHref = decodeURIComponent(mariaContact.getAttribute('href'))
    expect(mariaHref).toContain('mailto:royaltysalon@gmail.com')
    expect(mariaHref).toContain('Message for Maria Santos (Senior Stylist)')
    expect(mariaHref).toContain("I'd like to get in touch with Maria Santos")

    const joContact = screen.getByRole('link', {
      name: /Email the studio about Jo Cruz/i,
    })
    expect(decodeURIComponent(joContact.getAttribute('href'))).toContain(
      'Message for Jo Cruz',
    )

    const frontDesk = screen.getByRole('link', { name: 'Email the front desk' })
    expect(frontDesk.getAttribute('href')).toContain('mailto:royaltysalon@gmail.com')
    expect(screen.getByText(/personal contact details stay private/i)).toBeTruthy()
  })

  it('shows the empty state when the roster is empty', async () => {
    stubTeam({ data: { staff: [] } })
    render(<About />)
    await waitFor(() => expect(screen.getByText('Our team profiles are not available yet.')).toBeTruthy())
  })

  it('shows the empty state when the roster cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('failed to fetch') }))
    render(<About />)
    await waitFor(() => expect(screen.getByText('Our team profiles are not available yet.')).toBeTruthy())
  })

  it('shows staff bios verbatim with no demo or QA disclaimers', async () => {
    stubTeam({
      data: {
        staff: [
          {
            id: 'q1',
            firstName: 'Camille',
            lastName: 'Rivera',
            photoUrl: '/images/team/camille.jpg',
            position: 'Senior Stylist',
            bio: 'Camille Rivera takes a calm, detail-first approach to precision cutting and wearable styling.',
            specialties: [{ id: 'c1', name: 'Hair Cutting' }],
            coveredRoles: [],
          },
        ],
      },
    })
    render(<About />)
    await waitFor(() => expect(screen.getByText('Camille Rivera')).toBeTruthy())
    expect(screen.getByText(/Camille Rivera takes a calm, detail-first approach/)).toBeTruthy()
    expect(screen.queryByText(/QA demo/i)).toBeNull()
    expect(screen.queryByText(/illustrative/i)).toBeNull()
    expect(screen.queryByText(/not a real employee/i)).toBeNull()
  })

  it('shows no numbered section markers on the About page', async () => {
    stubTeam({ data: { staff: [] } })
    render(<About />)
    await waitFor(() => expect(screen.getByText('Our team profiles are not available yet.')).toBeTruthy())
    expect(screen.queryByText('001.')).toBeNull()
    expect(screen.queryByText('002.')).toBeNull()
  })
})
