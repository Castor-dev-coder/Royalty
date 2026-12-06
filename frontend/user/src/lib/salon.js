// Public salon details used across the customer site. Contact details are
// front-desk details only — individual staff email addresses and phone numbers
// are never exposed by the public roster.

export const SALON_PHONE = {
  // Set `configured` and the real front-desk number here when the studio
  // provides one; until then the number is not shown anywhere (a placeholder
  // number with a dead tel: link is worse than none). Staff phone numbers in
  // the back office are personal and are never published here.
  configured: false,
  value: '+63 9XX XXX XXXX',
  href: 'tel:+639XXXXXXXXX',
}

export const SALON_EMAIL = {
  value: 'royaltysalon@gmail.com',
  href: 'mailto:royaltysalon@gmail.com',
}

export const SALON_ADDRESS = {
  line1: '35 Rainbow Ave, Barangay 171',
  line2: 'Caloocan, Metro Manila',
  // Compact form for cards and chips where the full address would wrap.
  value: '35 Rainbow Ave, Brgy. 171, Caloocan',
  full: 'Royalty Hair and Nails Studio, 35 Rainbow Ave, Barangay 171, Caloocan, Metro Manila',
}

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
