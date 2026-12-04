import BrandMark from './BrandMark.jsx'
import { Link } from 'react-router-dom'
import { useToast } from '../context/useToast.jsx'
import { SALON_ADDRESS, SALON_EMAIL, SALON_PHONE } from '../lib/salon.js'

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
  {
    label: 'PHONE',
    value: SALON_PHONE.value,
    href: SALON_PHONE.href,
    icon: 'phone',
    copyable: true,
  },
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
    <footer className="site-footer border-t border-[rgba(212,180,92,0.18)] bg-[#080808] pt-13.75">
      <div className="mx-auto grid w-[min(100%-48px,1180px)] grid-cols-[minmax(0,1.35fr)_minmax(0,0.7fr)_minmax(0,1fr)] gap-[clamp(40px,8vw,120px)] pb-11 max-[680px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-[680px]:gap-x-6 max-[680px]:gap-y-9.5 max-[600px]:w-[min(100%-36px,1180px)]">
        <div className="max-[680px]:col-span-full">
          <Link className="flex items-center gap-2 text-(--text) no-underline" to="/">
            <BrandMark className="size-9.25" />
            <span className="flex flex-col leading-[1.15]">
              <strong className="type-brand-name text-(--gold)">
                Royalty
              </strong>
              <small className="type-brand-caption mt-0.75 text-[#c7c1b4]">
                HAIR &amp; NAILS STUDIO
              </small>
            </span>
          </Link>
          <p className="type-footer-tagline my-4.25 mb-2.5 text-(--gold)">
            Where Beauty Meets Royalty.
          </p>
          <p className="type-footer-description max-w-77.5 text-[#aaa69d]">
            A premier luxury salon in Caloocan City dedicated to making every
            client feel like royalty.
          </p>
          <div className="mt-4.5 flex gap-2.5" aria-label="Social media">
            <a className="grid size-8.5 place-items-center rounded-full border border-[rgba(212,180,92,0.56)] text-(--gold) transition-colors duration-180 hover:bg-[rgba(212,180,92,0.14)]" href="https://www.instagram.com/" aria-label="Instagram">
              <svg className="size-3.75 fill-none stroke-current stroke-[1.7]" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle className="fill-current stroke-none" cx="18" cy="6" r="1" />
              </svg>
            </a>
            <a className="grid size-8.5 place-items-center rounded-full border border-[rgba(212,180,92,0.56)] text-(--gold) transition-colors duration-180 hover:bg-[rgba(212,180,92,0.14)]" href="https://www.facebook.com/" aria-label="Facebook">
              <svg className="size-3.75 fill-current stroke-none stroke-[1.7]" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 21v-8h3l.5-4H14V7c0-1.2.4-2 2-2h2V1.4c-.4-.1-1.8-.2-3.4-.2C11.2 1.2 9 3.2 9 7v2H6v4h3v8h5Z" />
              </svg>
            </a>
          </div>
        </div>

        <div>
          <h2 className="type-footer-heading my-2 mb-5 text-(--gold)">
            QUICK LINKS
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3.25 p-0">
            {quickLinks.map((link) => (
              <li key={link.label}>
                <Link
                  className="type-footer-text cursor-pointer text-[#b8b3aa] no-underline transition-colors duration-180 hover:text-(--gold)"
                  onClick={(event) => {
                    event.stopPropagation()
                  }}
                  to={link.to}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="type-footer-heading my-2 mb-5 text-(--gold)">
            CONTACT US
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3.25 p-0">
            {contactDetails.map(({ label, value, href, icon, copyable }) => (
              <li
                className="type-footer-text flex items-start gap-3 text-[#c0bbb2]"
                key={label}
              >
                <span className="grid h-4.5 w-4 shrink-0 place-items-center text-center text-(--gold)">
                  <ContactIcon type={icon} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <small className="type-footer-caption text-[#a79f8e]">
                    {label}
                  </small>
                  <span className="flex min-w-0 items-start gap-1.5 [overflow-wrap:anywhere]">
                    {href ? (
                      <a className="text-inherit no-underline" href={href}>
                        {value}
                      </a>
                    ) : (
                      <span>{value}</span>
                    )}
                    {copyable && (
                      <button
                        aria-label={`Copy ${label.toLowerCase()}`}
                        className="mt-0.5 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--gold)] transition-colors hover:bg-[rgba(212,180,92,0.14)]"
                        onClick={() => copyValue(value, label)}
                        type="button"
                      >
                        <svg className="size-3 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24" aria-hidden="true">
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
      <div className="type-copyright mx-auto w-[min(100%-48px,1180px)] border-t border-[rgba(212,180,92,0.14)] py-4 text-center text-[#88847c] max-[600px]:w-[min(100%-36px,1180px)]">
        © 2026 Royalty Hair and Nails Studio. All rights reserved.
      </div>
    </footer>
  )
}

export default Footer
