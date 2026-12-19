// Customer gallery: horizontal auto-scrolling marquee rows of salon photos,
// grouped by service category. Two public sources are aggregated in read-only
// fashion (no new endpoints): visible review photos from GET /reviews and
// admin-uploaded service photos from GET /services (imageUrl). Photos are
// deduped by absolute URL across sources.
import { useEffect, useState } from 'react'
import EmptyState from './EmptyState.jsx'
import SafeImage from './SafeImage.jsx'
import { fetchReviewList, fetchServices } from '../lib/api.js'
import { useRecoveryTick } from '../lib/useOutage.js'
import './clients-gallery.css'

export const FALLBACK_GROUP = 'Client Gallery'

/** Normalizes a photo URL to its absolute form for cross-source dedupe. */
// eslint-disable-next-line react-refresh/only-export-components -- exported for tests; the helper file boundary is fixed by spec.
export function absoluteUrl(url) {
  try {
    return new URL(String(url), globalThis.location?.href ?? 'http://localhost/').href
  } catch {
    return String(url)
  }
}

// A review names its service in different places across payload shapes:
// top-level serviceName/serviceId when present, else the first appointment
// service. Either can be absent.
function reviewServiceRef(review) {
  const fromAppointment = review?.appointment?.services?.[0]
  return {
    serviceId: review?.serviceId ?? fromAppointment?.serviceId ?? null,
    serviceName: review?.serviceName ?? fromAppointment?.serviceName ?? null,
  }
}

// The API returns `visiblePhotos` (hidden/rejected/private already excluded
// server-side) on newer payloads and plain `photos` on older ones. The client
// still guards against any photo flagged hidden.
function photoList(review) {
  const list = review?.visiblePhotos ?? review?.photos ?? []
  return Array.isArray(list) ? list : []
}

function toRows(value, key) {
  if (Array.isArray(value)) return value
  const rows = value?.[key]
  return Array.isArray(rows) ? rows : []
}

/**
 * Aggregates both photo sources into ordered category groups.
 * Each entry: { url, group, tag, alt }. Review photos group under the review
 * service's category when it can be derived from the services catalogue,
 * otherwise 'Client Gallery'; service photos group by categoryName.
 * Admin/service photos are processed first, so a URL shared with a review
 * keeps its unlabelled official treatment.
 */
// eslint-disable-next-line react-refresh/only-export-components -- exported for tests; the helper file boundary is fixed by spec.
export function buildGalleryGroups({ reviews = [], services = [] } = {}) {
  const byId = new Map()
  const byName = new Map()
  for (const service of services) {
    if (!service) continue
    if (service.id != null) byId.set(String(service.id), service)
    if (typeof service.name === 'string' && service.name) {
      byName.set(service.name.toLowerCase(), service)
    }
  }

  const categoryFor = ({ serviceId, serviceName }) => {
    const match =
      (serviceId != null && byId.get(String(serviceId))) ||
      (serviceName ? byName.get(String(serviceName).toLowerCase()) : null)
    const category = match?.categoryName
    return typeof category === 'string' && category.trim() ? category.trim() : FALLBACK_GROUP
  }

  const seen = new Map()
  const groups = new Map()

  const add = (entry) => {
    const key = absoluteUrl(entry.url)
    if (seen.has(key)) return
    seen.set(key, entry)
    if (!groups.has(entry.group)) groups.set(entry.group, [])
    groups.get(entry.group).push(entry)
  }

  for (const service of services) {
    const group =
      typeof service?.categoryName === 'string' && service.categoryName.trim()
        ? service.categoryName.trim()
        : FALLBACK_GROUP
    const name = typeof service?.name === 'string' && service.name ? service.name : ''
    const serviceUrls = []
    const primary = typeof service?.imageUrl === 'string' ? service.imageUrl.trim() : ''
    if (primary) serviceUrls.push(primary)
    for (const photo of Array.isArray(service?.images) ? service.images : []) {
      const photoUrl = typeof photo?.url === 'string' ? photo.url.trim() : ''
      if (photoUrl) serviceUrls.push(photoUrl)
    }
    for (const url of serviceUrls) {
      add({
        url,
        group,
        tag: null,
        alt: name ? `Photo of ${name}` : `${group} service photo`,
      })
    }
  }

  for (const review of reviews) {
    const ref = reviewServiceRef(review)
    const group = categoryFor(ref)
    const serviceName = typeof ref.serviceName === 'string' && ref.serviceName ? ref.serviceName : ''
    for (const photo of photoList(review)) {
      const url = typeof photo?.url === 'string' ? photo.url.trim() : ''
      if (!url || photo?.hidden === true) continue
      const photoAlt = typeof photo?.alt === 'string' ? photo.alt.trim() : ''
      add({
        url,
        group,
        tag: null,
        alt: photoAlt || (serviceName ? `Client photo from ${serviceName}` : 'Client gallery photo'),
      })
    }
  }

  const order = [...groups.keys()].sort((a, b) => {
    if (a === FALLBACK_GROUP) return 1
    if (b === FALLBACK_GROUP) return -1
    return a.localeCompare(b)
  })
  return order.map((name) => ({ name, photos: groups.get(name) }))
}


// Local salon photography by genre, so the wall always covers every kind of
// work even before a service has an uploaded photo. API photos (above) lead
// the wall and dedupe against these by absolute URL.
const LOCAL_GENRE_PHOTOS = [
  { group: 'Hair Cutting', url: '/images/catalogue/service-hair-cutting.jpg', alt: 'Precision haircut at Royalty' },
  { group: 'Hair Cutting', url: '/images/gallery-barber-1.jpg', alt: 'Barber styling at Royalty' },
  { group: 'Hair Cutting', url: '/images/gallery-barber-2.jpg', alt: 'Barber work at Royalty' },
  { group: 'Hair Cutting', url: '/images/gallery-barber-3.jpg', alt: 'Clipper work at Royalty' },
  { group: 'Hair Cutting', url: '/images/gallery-barber-4.jpg', alt: 'Haircut finish at Royalty' },
  { group: 'Hair Cutting', url: '/images/gallery-barber-5.jpg', alt: 'Barber chair at Royalty' },
  { group: 'Hair Coloring', url: '/images/catalogue/service-hair-coloring.jpg', alt: 'Hair colouring at Royalty' },
  { group: 'Hair Coloring', url: '/images/hair-coloring.png', alt: 'Colour work at Royalty' },
  { group: 'Hair Coloring', url: '/images/gallery-hair-3.jpg', alt: 'Coloured hair at Royalty' },
  { group: 'Hair Styling', url: '/images/catalogue/service-hair-styling.jpg', alt: 'Hair styling at Royalty' },
  { group: 'Hair Styling', url: '/images/gallery-hair-2.jpg', alt: 'Styled hair at Royalty' },
  { group: 'Hair Styling', url: '/images/gallery-hair-4.jpg', alt: 'Finished style at Royalty' },
  { group: 'Hair Treatment', url: '/images/hair-treatment.jpg', alt: 'Hair treatment at Royalty' },
  { group: 'Hair Treatment', url: '/images/gallery-hair-1.jpg', alt: 'Treated hair at Royalty' },
  { group: 'Hair Treatment', url: '/images/gallery-beauty-3.jpg', alt: 'Treated waves at Royalty' },
  { group: 'Hair Treatment', url: '/images/gallery-hair-5.jpg', alt: 'Glossy treated hair at Royalty', pos: '80% 50%' },
  { group: 'Nails', url: '/images/catalogue/service-nails.jpg', alt: 'Nail work at Royalty' },
  { group: 'Nails', url: '/images/gallery-beauty-4.jpg', alt: 'Nail finish at Royalty' },
  { group: 'Beauty', url: '/images/gallery-beauty-1.jpg', alt: 'Beauty work at Royalty' },
  { group: 'Beauty', url: '/images/gallery-beauty-2.jpg', alt: 'Beauty styling at Royalty' },
]

/**
 * Flattens the API groups into one wall. Uploaded service and review photos
 * replace the local genre placeholders once any real photo exists; the local
 * sets are only a fallback so the wall is never empty before the first upload.
 */
function buildWallPhotos(groups) {
  const seen = new Set()
  const wall = []
  const push = (photo) => {
    const key = absoluteUrl(photo.url)
    if (seen.has(key)) return
    seen.add(key)
    wall.push(photo)
  }
  for (const group of groups) {
    for (const photo of group.photos) push(photo)
  }
  if (wall.length > 0) return wall
  const byGroup = new Map()
  for (const photo of LOCAL_GENRE_PHOTOS) {
    if (!byGroup.has(photo.group)) byGroup.set(photo.group, [])
    byGroup.get(photo.group).push(photo)
  }
  const queues = [...byGroup.values()].map((queue) => [...queue])
  let added = true
  while (added) {
    added = false
    for (const queue of queues) {
      const photo = queue.shift()
      if (photo) {
        added = true
        push(photo)
      }
    }
  }
  return wall
}

// Hand-placed collage layout (percent of the oblong wall, degrees of tilt):
// prints overlap in layers like photos pinned up, widest at the center.
// Every tile stays inside the wall (x + w and y + rendered height < 100%):
// edge prints must never clip.
const TILE_LAYOUT = [
  { x: 3, y: 8, w: 27, r: -2, a: '3 / 2' },
  { x: 27, y: 2, w: 19, r: 2, a: '4 / 3' },
  { x: 45, y: 6, w: 22, r: -1, a: '4 / 3' },
  { x: 66, y: 3, w: 17, r: 3, a: '3 / 2' },
  { x: 81, y: 10, w: 15, r: -3, a: '4 / 3' },
  { x: 9, y: 36, w: 20, r: 1, a: '4 / 3' },
  { x: 27, y: 32, w: 24, r: -2, a: '3 / 2' },
  { x: 50, y: 28, w: 19, r: 2, a: '4 / 3' },
  { x: 68, y: 34, w: 22, r: -1, a: '4 / 3' },
  { x: 19, y: 60, w: 22, r: 2, a: '4 / 3' },
  { x: 39, y: 56, w: 25, r: -2, a: '3 / 2' },
  { x: 63, y: 60, w: 19, r: 1, a: '4 / 3' },
  { x: 81, y: 56, w: 15, r: -4, a: '3 / 2' },
  { x: 5, y: 72, w: 17, r: -1, a: '4 / 3' },
  { x: 23, y: 72, w: 18, r: 3, a: '4 / 3' },
  { x: 44, y: 76, w: 16, r: -2, a: '3 / 2' },
  { x: 60, y: 72, w: 18, r: 2, a: '4 / 3' },
  { x: 79, y: 74, w: 16, r: -3, a: '4 / 3' },
  { x: 36, y: 16, w: 13, r: 4, a: '1 / 1' },
  { x: 56, y: 45, w: 14, r: -4, a: '1 / 1' },
  { x: 15, y: 18, w: 13, r: -3, a: '1 / 1' },
  { x: 72, y: 66, w: 13, r: 3, a: '1 / 1' },
]

function ClientsGallery() {
  // Refetches the gallery whenever an outage recovers, like the other pages.
  const recoveryTick = useRecoveryTick()
  // null while loading; the wall itself is never empty (local genre photos
  // always fill it), so the empty state is only a safety net.
  const [groups, setGroups] = useState(null)

  useEffect(() => {
    let stale = false
    Promise.allSettled([fetchServices(), fetchReviewList({ page: 1, limit: 100 })]).then(
      ([servicesResult, reviewsResult]) => {
        if (stale) return
        const services =
          servicesResult.status === 'fulfilled' ? toRows(servicesResult.value, 'services') : []
        const reviews =
          reviewsResult.status === 'fulfilled' ? toRows(reviewsResult.value, 'reviews') : []
        setGroups(buildGalleryGroups({ reviews, services }))
      },
    )
    return () => {
      stale = true
    }
  }, [recoveryTick])

  if (!groups) return null

  const wall = buildWallPhotos(groups)

  if (wall.length === 0) {
    return (
      <div className="cg-root cg-root--empty">
        <EmptyState
          image="/images/empty-states/empty-gallery.svg"
          message="Client photos and stylist portfolios will appear here once they are published."
          title="No gallery photos yet"
        />
      </div>
    )
  }

  return (
    <div className="cg-root">
      <ul className="cg-wall" aria-label="Royalty salon photo wall">
        {wall.map((photo, index) => {
          const placed = TILE_LAYOUT[index % TILE_LAYOUT.length]
          return (
            <li
              className="cg-tile"
              key={photo.url}
              style={{
                top: `${placed.y}%`,
                zIndex: index + 1,
                '--lx': `${placed.x}%`,
                '--tw': `${placed.w}%`,
                '--tilt': `rotate(${placed.r}deg)`,
              }}
            >
              <figure className="cg-tile-frame">
                <SafeImage
                  alt={photo.alt}
                  className="cg-tile-img"
                  loading={index < 8 ? 'eager' : 'lazy'}
                  src={photo.url}
                  style={{ aspectRatio: placed.a, objectPosition: photo.pos }}
                />
                <figcaption className="cg-tile-label">{photo.group}</figcaption>
              </figure>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default ClientsGallery
