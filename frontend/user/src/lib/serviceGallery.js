// Local service photography. A service shows at most ten photos: the
// uploaded gallery (service.images, set in the back office) leads, the
// legacy single uploaded image follows, and the local category set fills
// any remaining slots. The catalogue has one photo per category, so a
// service borrows the closest category set and may add gallery shots that
// show the same kind of work.
const BY_CATEGORY = {
  'hair cutting': [
    '/images/catalogue/service-hair-cutting.jpg',
    '/images/gallery-barber-1.jpg',
    '/images/gallery-barber-2.jpg',
  ],
  'hair coloring': [
    '/images/catalogue/service-hair-coloring.jpg',
    '/images/hair-coloring.png',
    '/images/gallery-hair-5.jpg',
  ],
  hair: [
    '/images/catalogue/service-hair-styling.jpg',
    '/images/hair-treatment.jpg',
    '/images/gallery-hair-1.jpg',
  ],
  nails: [
    '/images/catalogue/service-nails.jpg',
    '/images/gallery-beauty-5.jpg',
    '/images/hero.jpg',
  ],
  beauty: [
    '/images/gallery-beauty-5.jpg',
    '/images/hero.jpg',
    '/images/stylist-curling-hair.jpg',
  ],
}

const BY_KEYWORD = [
  {
    pattern: /nail|manicure|pedicure|polish|gel/i,
    photos: BY_CATEGORY.nails,
  },
  {
    pattern: /colour|color|highlight|balayage|dye|tint/i,
    photos: BY_CATEGORY['hair coloring'],
  },
  {
    pattern: /cut|trim|fringe|barber|shave/i,
    photos: BY_CATEGORY['hair cutting'],
  },
  {
    pattern: /rebond|perm|treatment|keratin|blow|style|styling|curl|updo|bridal/i,
    photos: BY_CATEGORY.hair,
  },
  {
    pattern: /facial|brow|lash|makeup|wax|massage|spa/i,
    photos: BY_CATEGORY.beauty,
  },
]

const FALLBACK = ['/images/hero.jpg', '/images/stylist-curling-hair.jpg']

export const MAX_SERVICE_PHOTOS = 10

/**
 * Returns up to ten photos for a service. Uploaded back-office photos lead
 * (service.images in position order, then the legacy service.imageUrl), so
 * the pictures a manager sets are the pictures customers see; the local
 * category set fills any remaining carousel slots. Matching is category
 * first, then service-name keywords, then a generic salon pair. Never
 * returns more than MAX_SERVICE_PHOTOS and never duplicates a path.
 */
export function servicePhotos(service) {
  const category = String(service?.categoryName ?? '').trim().toLowerCase()
  const name = String(service?.name ?? '').trim()
  const keywordMatch = BY_KEYWORD.find((entry) => entry.pattern.test(name))
  const localPhotos = BY_CATEGORY[category] ?? keywordMatch?.photos ?? FALLBACK
  const uploadedGallery = (Array.isArray(service?.images) ? service.images : [])
    .map((photo) => (typeof photo === 'string' ? photo : photo?.url))
    .filter((url) => typeof url === 'string' && url.trim() !== '')
    .map((url) => url.trim())
  const uploaded = typeof service?.imageUrl === 'string' ? service.imageUrl.trim() : ''
  const photos = uploaded
    ? [...uploadedGallery, uploaded, ...localPhotos]
    : [...uploadedGallery, ...localPhotos]
  return [...new Set(photos)].slice(0, MAX_SERVICE_PHOTOS)
}

export function servicePhotoAlt(serviceName, index) {
  return `${serviceName} service photo ${index + 1}`
}
