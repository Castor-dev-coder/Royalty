// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import ClientsGallery, { FALLBACK_GROUP, buildGalleryGroups } from './ClientsGallery.jsx'
import { invalidatePublicCache } from '../lib/api.js'
import { resetOutageState } from '../lib/outage.js'

function jsonResponse(status, body = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

// Serves both public sources the gallery aggregates.
function stubSources({ services = [], reviews = [] } = {}) {
  const fetchMock = vi.fn(async (input) => {
    const url = String(input)
    if (url.includes('/services')) return jsonResponse(200, { data: { services } })
    if (url.includes('/reviews')) return jsonResponse(200, { data: { reviews } })
    return jsonResponse(404, { error: { message: 'Not found.' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const SERVICES = [
  {
    id: 'srv-hair',
    name: 'Deep Conditioning Treatment',
    categoryName: 'Hair',
    imageUrl: null,
  },
  {
    id: 'srv-nails',
    name: 'Deluxe Gel Manicure',
    categoryName: 'Nails',
    imageUrl: 'https://cdn.example.com/nails.jpg',
  },
  {
    id: 'srv-cut',
    name: 'Fringe Trim',
    categoryName: 'Hair Cutting',
    imageUrl: null,
  },
]

const REVIEWS = [
  {
    id: 'r1',
    comment: 'My hair felt softer for days after the treatment. · QA sample review',
    photos: [{ position: 1, url: 'https://cdn.example.com/review-1.jpg' }],
    appointment: {
      services: [{ serviceId: 'srv-hair', serviceName: 'Deep Conditioning Treatment' }],
    },
  },
  {
    id: 'r2',
    comment: 'Quick fringe trim before an event. · QA sample review',
    visiblePhotos: [{ id: 'p2', url: 'https://cdn.example.com/review-2.jpg', alt: 'Fresh fringe trim' }],
    serviceId: 'srv-cut',
    serviceName: 'Fringe Trim',
  },
  {
    id: 'r3',
    comment: 'It went great.',
    photos: [
      { url: 'https://cdn.example.com/hidden.jpg', hidden: true },
      { url: 'https://cdn.example.com/no-category.jpg' },
    ],
  },
]

function wallImages(container) {
  return [...container.querySelectorAll('.cg-tile-img')]
}

// The wall never mirrors tiles, so distinct source URLs are the photo count.
function distinctSrcs(container) {
  return [...new Set(wallImages(container).map((image) => image.src))]
}

function tileLabels(container) {
  return [...container.querySelectorAll('.cg-tile-label')].map((node) => node.textContent)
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

describe('ClientsGallery', () => {
  it('renders a picture wall from uploaded photos with lazy, meaningful images', async () => {
    const fetchMock = stubSources({ services: SERVICES, reviews: REVIEWS })
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())

    // Both public sources were consulted.
    const urls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(urls.some((url) => url.includes('/services'))).toBe(true)
    expect(urls.some((url) => url.includes('/reviews'))).toBe(true)

    // API groups are shown; local placeholders stay out once real photos exist.
    const labels = tileLabels(container)
    expect(labels).toEqual(expect.arrayContaining(['Hair', 'Hair Cutting', 'Nails', FALLBACK_GROUP]))
    expect(labels).not.toContain('Hair Coloring')

    const images = wallImages(container)
    for (const image of images) {
      expect(['lazy', 'eager']).toContain(image.getAttribute('loading'))
      expect(image.alt.trim().length).toBeGreaterThan(0)
    }
    const alts = images.map((image) => image.alt)
    expect(alts).toContain('Client photo from Deep Conditioning Treatment')
    expect(alts).toContain('Fresh fringe trim')
    expect(alts).toContain('Photo of Deluxe Gel Manicure')
    expect(alts).toContain('Client gallery photo')

    // Local genre placeholders are hidden while real photos are present.
    expect(distinctSrcs(container).some((src) => src.includes('/images/catalogue/service-nails.jpg'))).toBe(false)

    // Photos flagged hidden are excluded client-side too.
    expect(container.querySelector('img[src="https://cdn.example.com/hidden.jpg"]')).toBeNull()
  })

  it('shows review-derived photos without any demo or QA label', async () => {
    stubSources({ services: SERVICES, reviews: REVIEWS })
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())

    expect(container.querySelector('.cg-tag')).toBeNull()
    expect(screen.queryByText(/QA/)).toBeNull()
    expect(wallImages(container).some((image) => image.alt === 'Photo of Deluxe Gel Manicure')).toBe(true)
  })

  it('dedupes by absolute URL across the two sources, keeping the unlabelled service photo', async () => {
    stubSources({
      services: [{ id: 's1', name: 'Gel Manicure', categoryName: 'Nails', imageUrl: 'https://cdn.example.com/same.jpg' }],
      reviews: [
        {
          id: 'r1',
          comment: 'Great color. · QA sample review',
          photos: [{ url: 'https://cdn.example.com/same.jpg' }],
          serviceId: 's1',
          serviceName: 'Gel Manicure',
        },
      ],
    })
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())

    expect(distinctSrcs(container).filter((src) => src === 'https://cdn.example.com/same.jpg')).toHaveLength(1)
  })

  it('groups under the fallback name when the service category cannot be derived', async () => {
    stubSources({
      services: [],
      reviews: [
        {
          id: 'r9',
          comment: 'Lovely. · QA sample review',
          visiblePhotos: [{ url: 'https://cdn.example.com/unknown-service.jpg' }],
          serviceId: 'missing-service',
          serviceName: 'Mystery Service',
        },
      ],
    })
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())

    expect(tileLabels(container)).toContain(FALLBACK_GROUP)
    expect(wallImages(container).some((image) => image.alt === 'Client photo from Mystery Service')).toBe(true)
  })

  it('fills the wall with local genre photos when no API photo is eligible', async () => {
    stubSources({
      services: [{ id: 's1', name: 'Hair Color', categoryName: 'Hair Coloring', imageUrl: null }],
      reviews: [
        {
          id: 'r1',
          comment: 'Nice.',
          photos: [{ url: 'https://cdn.example.com/hidden.jpg', hidden: true }],
        },
      ],
    })
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())

    expect(wallImages(container).length).toBeGreaterThan(10)
    expect(tileLabels(container)).toEqual(
      expect.arrayContaining(['Hair Coloring', 'Hair Styling', 'Hair Treatment', 'Nails', 'Beauty']),
    )
    expect(screen.queryByText(/QA/)).toBeNull()
  })

  it('fills the wall with local genre photos when both sources fail to load', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('failed to fetch')
      }),
    )
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())
    expect(wallImages(container).length).toBeGreaterThan(10)
  })

  it('renders each photo once with no marquee controls', async () => {
    stubSources({ services: SERVICES, reviews: REVIEWS })
    const { container } = render(<ClientsGallery />)
    await waitFor(() => expect(container.querySelector('.cg-wall')).toBeTruthy())

    expect(screen.queryByRole('button', { name: /PAUSE|PLAY/ })).toBeNull()
    // No mirrored duplicates: tile count equals distinct photo count.
    expect(wallImages(container)).toHaveLength(distinctSrcs(container).length)
  })
})

describe('buildGalleryGroups', () => {
  it('favors visiblePhotos and reads service refs from either payload shape', () => {
    const groups = buildGalleryGroups({
      services: [{ id: 'svc1', name: 'Updo', categoryName: 'Hair' }],
      reviews: [
        {
          id: 'a',
          comment: 'x · QA sample review',
          visiblePhotos: [{ url: 'https://cdn.example.com/visible.jpg' }],
          serviceName: 'Updo',
          serviceId: 'svc1',
        },
        {
          id: 'b',
          comment: 'y · QA sample review',
          photos: [{ url: 'https://cdn.example.com/legacy.jpg' }],
          appointment: { services: [{ serviceId: 'svc1', serviceName: 'Updo' }] },
        },
      ],
    })
    expect(groups.map((group) => group.name)).toEqual(['Hair'])
    expect(groups[0].photos.map((photo) => photo.url)).toEqual([
      'https://cdn.example.com/visible.jpg',
      'https://cdn.example.com/legacy.jpg',
    ])
    expect(groups[0].photos.every((photo) => photo.tag === null)).toBe(true)
  })

  it('drops duplicate absolute URLs and photos flagged hidden', () => {
    const groups = buildGalleryGroups({
      services: [
        { id: 'svc1', name: 'Manicure', categoryName: 'Nails', imageUrl: 'https://cdn.example.com/dup.jpg' },
      ],
      reviews: [
        {
          id: 'a',
          comment: 'x · QA sample review',
          photos: [
            { url: 'https://cdn.example.com/dup.jpg' },
            { url: 'https://cdn.example.com/dup.jpg' },
            { url: 'https://cdn.example.com/gone.jpg', hidden: true },
            { url: '' },
          ],
          serviceId: 'svc1',
          serviceName: 'Manicure',
        },
      ],
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].photos).toHaveLength(1)
    expect(groups[0].photos[0]).toMatchObject({ url: 'https://cdn.example.com/dup.jpg', tag: null })
  })

  it('includes every admin-uploaded service gallery photo, not only the primary imageUrl', () => {
    const groups = buildGalleryGroups({
      services: [
        {
          id: 'svc1',
          name: 'Balayage',
          categoryName: 'Hair Coloring',
          imageUrl: 'https://cdn.example.com/services/primary.jpg',
          images: [
            { id: 'p1', position: 1, url: 'https://cdn.example.com/services/primary.jpg' },
            { id: 'p2', position: 2, url: 'https://cdn.example.com/services/second.jpg' },
            { id: 'p3', position: 3, url: 'https://cdn.example.com/services/third.jpg' },
            { id: 'p4', position: 4, url: '' },
          ],
        },
      ],
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].name).toBe('Hair Coloring')
    expect(groups[0].photos.map((photo) => photo.url)).toEqual([
      'https://cdn.example.com/services/primary.jpg',
      'https://cdn.example.com/services/second.jpg',
      'https://cdn.example.com/services/third.jpg',
    ])
  })
})
