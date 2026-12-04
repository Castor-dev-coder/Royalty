import { describe, expect, it } from 'vitest'
import { MAX_SERVICE_PHOTOS, servicePhotoAlt, servicePhotos } from './serviceGallery.js'

describe('servicePhotos', () => {
  it('returns at most three unique local photos', () => {
    const photos = servicePhotos({ name: 'Gel Manicure', categoryName: 'Nails' })

    expect(photos.length).toBeLessThanOrEqual(MAX_SERVICE_PHOTOS)
    expect(new Set(photos).size).toBe(photos.length)
    expect(photos[0]).toBe('/images/catalogue/service-nails.jpg')
  })

  it('matches the category before the service-name keyword', () => {
    const photos = servicePhotos({ name: 'Haircut and blow dry', categoryName: 'Hair Coloring' })

    expect(photos[0]).toBe('/images/catalogue/service-hair-coloring.jpg')
  })

  it('falls back to name keywords for an unknown category', () => {
    const photos = servicePhotos({ name: 'Balayage refresh', categoryName: 'Signature' })

    expect(photos[0]).toBe('/images/catalogue/service-hair-coloring.jpg')
  })

  it('falls back to salon photos for an unknown service', () => {
    expect(servicePhotos({ name: 'Consultation', categoryName: 'Other' })).toEqual([
      '/images/hero.jpg',
      '/images/stylist-curling-hair.jpg',
    ])
  })

  it('builds descriptive alt text', () => {
    expect(servicePhotoAlt('Gel Manicure', 0)).toBe('Gel Manicure service photo 1')
  })
})
