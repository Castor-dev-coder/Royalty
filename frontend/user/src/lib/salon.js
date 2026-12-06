// Public salon details used across the customer site. Contact details are
// front-desk details only — individual staff email addresses and phone numbers
// are never exposed by the public roster.

export const SALON_PHONE = {
  // Front-desk number (staff personal numbers in the back office are never
  // published). `configured` gates every phone UI; the number itself lives
  // only here.
  configured: true,
  value: '+63 968 873 2532',
  href: 'tel:+639688732532',
}

export const SALON_EMAIL = {
  value: 'royaltysalon@gmail.com',
  href: 'mailto:royaltysalon@gmail.com',
}

export const SALON_ADDRESS = {
  line1: '0001 A. Walnut St., Rainbow Village 5, Bagumbong',
  line2: 'Barangay 171, Caloocan City 1400, Metro Manila',
  // Compact form for cards and chips where the full address would wrap.
  value: '0001 A. Walnut St., Rainbow Village 5, Bagumbong, Caloocan',
  short: 'A. Walnut St., Bagumbong, Caloocan',
  full: 'Royalty Hair and Nails Studio, 0001 A. Walnut St., Rainbow Village 5, Bagumbong, Barangay 171, Caloocan City 1400, Metro Manila',
}

export const SALON_FACEBOOK = {
  label: 'Facebook',
  value: 'Royalty Hair and Nails Studio',
  href: 'https://www.facebook.com/people/Royalty-Hair-and-Nails-Studio-Official/61575746730641/',
}

// No verified public Instagram handle for the studio could be confirmed;
// set this to { value, href } when one is confirmed and it appears
// alongside Facebook everywhere automatically.
export const SALON_INSTAGRAM = null

export const SALON_MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  SALON_ADDRESS.full,
)}`

function emailHrefFor(subject, body) {
  const params = []
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`)
  if (body) params.push(`body=${encodeURIComponent(body)}`)
  return `${SALON_EMAIL.href}${params.length > 0 ? `?${params.join('&')}` : ''}`
}

/**
 * A prefilled email to the front desk. The team member's name is kept in the
 * subject and body so the front desk can route the message without exposing
 * anyone's personal email address.
 */
export function contactTeamHref(name = 'the Royalty team', role = '') {
  const who = String(name).trim() || 'the Royalty team'
  const roleLabel = String(role).trim()
  const subject = `Message for ${who}${roleLabel ? ` (${roleLabel})` : ''}`
  const body = [
    'Hello Royalty team,',
    '',
    `I'd like to get in touch with ${who}${roleLabel ? ` (${roleLabel})` : ''}.`,
    '',
    'My message:',
    '',
    'Thank you,',
  ].join('\n')
  return emailHrefFor(subject, body)
}
