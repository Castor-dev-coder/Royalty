import BrandMark from './BrandMark.jsx'
import { Link } from 'react-router-dom'
import { useToast } from '../context/useToast.jsx'
import { SALON_ADDRESS, SALON_EMAIL, SALON_FACEBOOK, SALON_INSTAGRAM, SALON_PHONE } from '../lib/salon.js'

const signedOutLinks = [
  { label: 'Home', to: '/' }, { label: 'Services', to: '/services' },
  { label: 'Reviews', to: '/reviews' },
  { label: 'About', to: '/about' },
  { label: 'Visit us', to: '/visit' },
  { label: 'Contact', to: '/visit#contact-team' },
]
const signedInLinks = [
  { label: 'Services', to: '/services' },
  { label: 'Reviews', to: '/reviews' },
  { label: 'About', to: '/about' },
  { label: 'Visit us', to: '/visit' },
  { label: 'Contact', to: '/visit#contact-team' },
]

const contactDetails = [
  {
    label: 'EMAIL',
    value: SALON_EMAIL.value,
    href: SALON_EMAIL.href,
    icon: 'email',
    copyable: true,
  },
  ...(SALON_PHONE.configured
    ? [
        {
          label: 'PHONE',
          value: SALON_PHONE.value,
          href: SALON_PHONE.href,
          icon: 'phone',
          copyable: true,
        },
      ]
    : []),
  {
    label: 'ADDRESS',
    value: SALON_ADDRESS.value,
    icon: 'location',
  },
]

function ContactIcon({ type }) {
  if (type === 'phone') {
    return (
      <svg className="size-3.75 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] stroke-[1.4]" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 3h3l2 5-2 2a15 15 0 0 0 5 5l2-2 5 2v3c0 1-1 2-2 2A16 16 0 0 1 4 5c0-1 1-2 2-2Z" />
      </svg>
    )
  }

  if (type === 'location') {
    return (
      <svg className="size-3.75 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] stroke-[1.4]" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
        <circle cx="12" cy="10" r="2" />
      </svg>
    )
  }

  return (
    <svg className="size-3.75 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] stroke-[1.4]" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  )
}

function Footer({ user }) {
  const quickLinks = user ? signedInLinks : signedOutLinks
  const { showToast } = useToast()

  // Copying real contact details is one of the few genuinely useful one-tap
  // actions in the footer, so it reports success or failure honestly.
  async function copyValue(value, label) {
    const name = `${label.charAt(0)}${label.slice(1).toLowerCase()}`
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        // Fallback for non-secure origins where the async clipboard API is
        // unavailable.
        const helper = document.createElement('textarea')
        helper.value = value
        helper.setAttribute('readonly', '')
        helper.style.position = 'fixed'
        helper.style.opacity = '0'
        document.body.appendChild(helper)
        helper.select()
        const copied = document.execCommand('copy')
        helper.remove()
        if (!copied) throw new Error('copy command rejected')
      }
      showToast('success', `${name} copied to clipboard.`)
    } catch {
      showToast('error', `Could not copy the ${label.toLowerCase()}.`)
    }
  }

  return (
    <footer className="footer-paper">
      <div className="section-shell footer-paper__top">
        <div className="footer-paper__brand">
          <Link className="footer-paper__wordmark" to="/">
            <BrandMark className="size-10" />
            <span>
              <strong>Royalty</strong>
              <small>Hair &amp; Nails Studio</small>
            </span>
          </Link>
          <p className="footer-paper__tagline">Where Beauty Meets Royalty.</p>
          <p className="footer-paper__description">
            A premier luxury salon in Caloocan City dedicated to making every
            client feel like royalty.
          </p>
          <div className="footer-paper__socials" aria-label="Social media">
            {SALON_INSTAGRAM && (
              <a href={SALON_INSTAGRAM.href} aria-label="Instagram" rel="noreferrer" target="_blank">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle className="fill-current stroke-none" cx="18" cy="6" r="1" />
                </svg>
              </a>
            )}
            <a href={SALON_FACEBOOK.href} aria-label="Facebook" rel="noreferrer" target="_blank">
              <svg className="fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 21v-8h3l.5-4H14V7c0-1.2.4-2 2-2h2V1.4c-.4-.1-1.8-.2-3.4-.2C11.2 1.2 9 3.2 9 7v2H6v4h3v8h5Z" />
              </svg>
            </a>
          </div>
        </div>

        <div>
          <h2 className="footer-paper__heading">Explore</h2>
          <ul className="footer-paper__links">
            {quickLinks.map((link) => (
              <li key={link.label}>
                <Link to={link.to}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="footer-paper__heading">Visit &amp; contact</h2>
          <ul className="footer-paper__contact">
            {contactDetails.map(({ label, value, href, icon, copyable }) => (
              <li key={label}>
                <ContactIcon type={icon} />
                <span className="footer-paper__contact-body">
                  <small>{label}</small>
                  <span>
                    {href ? <a href={href}>{value}</a> : <span>{value}</span>}
                    {copyable && (
                      <button
                        aria-label={`Copy ${label.toLowerCase()}`}
                        className="footer-paper__copy"
                        onClick={() => copyValue(value, label)}
                        type="button"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <rect height="13" rx="2" width="13" x="9" y="9" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                      </button>
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="section-shell footer-paper__bottom">
        <p>© 2026 Royalty Hair and Nails Studio. All rights reserved.</p>
        <div className="footer-paper__legal">
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms &amp; conditions</Link>
        </div>
      </div>
    </footer>
  )
}

export default Footer
