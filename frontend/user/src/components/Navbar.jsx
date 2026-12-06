import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import BrandMark from './BrandMark.jsx'
import Dialog from './Dialog.jsx'

import { useTheme } from '../context/useTheme.jsx'
import { SALON_ADDRESS } from '../lib/salon.js'

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  return (
    <button
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      className="nav-theme"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      type="button"
    >
      {isDark ? (
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg aria-hidden="true" className="nav-theme__moon" viewBox="0 0 24 24">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  )
}

// Split editorial navigation: two links either side of the wordmark. Home is
// always the brand itself, so the left/right groups stay short and calm.
const primaryLinks = [
  { label: 'Services', to: '/services' },
  { label: 'Reviews', to: '/reviews' },
]

const secondaryLinks = [
  { label: 'About', to: '/about' },
  { label: 'Visit', to: '/visit' },
]

function Navbar({ user, onLogout }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Open state is scoped to the route it was opened on, so navigating (or
  // pressing Back) closes both menus without extra effects.
  const [menuOpenAt, setMenuOpenAt] = useState(null)
  const [accountOpenAt, setAccountOpenAt] = useState(null)
  // Online booking is not released yet: the nav call-to-action explains that
  // instead of opening a sign-in dialog nobody needs for a display site.
  const [bookingSoonOpen, setBookingSoonOpen] = useState(false)
  const menuOpen = menuOpenAt === pathname
  const accountOpen = accountOpenAt === pathname
  const accountRef = useRef(null)
  const accountButtonRef = useRef(null)

  // The account menu closes on outside click and on Escape.
  useEffect(() => {
    if (!accountOpen) return undefined
    function handlePointerDown(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpenAt(null)
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setAccountOpenAt(null)
        accountButtonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [accountOpen])

  function handleRouteClick() {
    setMenuOpenAt(null)
  }

  function isActive(item) {
    return pathname === item.to
  }

  function renderLink(item) {
    return (
      <li key={item.label}>
        <Link
          aria-current={isActive(item) ? 'page' : undefined}
          className="nav-link"
          onClick={handleRouteClick}
          to={item.to}
        >
          {item.label}
        </Link>
      </li>
    )
  }

  const mobileLinks = [...primaryLinks, ...secondaryLinks]

  return (
    <>
      <div className="announcement-bar">
        <div className="announcement-bar__inner">
          <span>No online booking — browse the menu, then visit the studio</span>
          <Link onClick={handleRouteClick} to="/visit">
            {SALON_ADDRESS.short}
          </Link>
        </div>
      </div>

      <header className="site-header">
        <nav aria-label="Main navigation" className="site-header__nav">
          <div className="nav-side nav-side--left">
            <button
              aria-controls="mobile-navigation"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="nav-menu-toggle"
              onClick={() => setMenuOpenAt(menuOpen ? null : pathname)}
              type="button"
            >
              <span />
              <span />
              <span />
            </button>
            <ul className="nav-links">{primaryLinks.map(renderLink)}</ul>
          </div>

          <Link
            aria-label="Royalty Hair and Nails Studio home"
            className="nav-brand"
            onClick={handleRouteClick}
            to="/"
          >
            <BrandMark className="nav-brand__mark" />
            <span className="nav-brand__word">
              <span className="nav-brand__name">Royalty</span>
              <span className="nav-brand__caption">Hair &amp; Nails Studio</span>
            </span>
          </Link>

          <div className="nav-side nav-side--right">
            <ul className="nav-links">{secondaryLinks.map(renderLink)}</ul>
            <ThemeToggle />
            {user ? (
              <div className="nav-account" ref={accountRef}>
                <button
                  aria-expanded={accountOpen}
                  aria-label={`Signed in as ${user.name}`}
                  className="account-trigger"
                  onClick={() => setAccountOpenAt(accountOpen ? null : pathname)}
                  ref={accountButtonRef}
                  type="button"
                >
                  <span className="account-trigger__name">
                    {user.name?.split(' ')[0] || 'Account'}
                  </span>
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="m5 9 7 7 7-7" />
                  </svg>
                </button>
                <div className={`account-menu${accountOpen ? ' is-open' : ''}`}>
                  <p className="account-menu__email">{user.email}</p>
                  <button
                    onClick={() => {
                      setAccountOpenAt(null)
                      navigate('/profile')
                    }}
                    type="button"
                  >
                    Profile
                  </button>
                  <button
                    onClick={() => {
                      setAccountOpenAt(null)
                      navigate('/settings')
                    }}
                    type="button"
                  >
                    Settings
                  </button>
                  <button
                    className="account-menu__signout"
                    onClick={() => {
                      setAccountOpenAt(null)
                      onLogout()
                    }}
                    type="button"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="nav-login"
                aria-label="Online booking coming soon"
                onClick={() => {
                  setMenuOpenAt(null)
                  setBookingSoonOpen(true)
                }}
                type="button"
              >
                Booking soon
              </button>
            )}
          </div>
        </nav>

        <div
          className="nav-mobile-panel"
          data-open={menuOpen}
          id="mobile-navigation"
        >
          <ul>{mobileLinks.map(renderLink)}</ul>
          <div className="nav-mobile-panel__actions">
            {user ? (
              <>
                <p className="nav-mobile-panel__email">{user.email}</p>
                <button
                  className="nav-login"
                  onClick={() => {
                    setMenuOpenAt(null)
                    navigate('/profile')
                  }}
                  type="button"
                >
                  Profile
                </button>
                <button
                  className="nav-login"
                  onClick={() => {
                    setMenuOpenAt(null)
                    navigate('/settings')
                  }}
                  type="button"
                >
                  Settings
                </button>
                <button
                  className="nav-login nav-login--quiet"
                  onClick={() => {
                    setMenuOpenAt(null)
                    onLogout()
                  }}
                  type="button"
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                className="nav-login"
                aria-label="Online booking coming soon"
                onClick={() => {
                  setMenuOpenAt(null)
                  setBookingSoonOpen(true)
                }}
                type="button"
              >
                Booking soon
              </button>
            )}
          </div>
        </div>
      </header>

      {bookingSoonOpen && (
        <Dialog
          backdropClassName="bg-[rgba(0,0,0,0.78)] p-6 backdrop-blur-[5px] max-[680px]:p-3"
          labelledBy="booking-soon-title"
          onClose={() => setBookingSoonOpen(false)}
          panelClassName="confirm-dialog-panel relative w-[min(100%,430px)] min-w-0 rounded-[9px] px-8 py-9 text-center"
        >
          <p className="type-section-eyebrow confirm-dialog-panel__eyebrow m-0">COMING SOON</p>
          <h2 className="confirm-dialog-panel__title m-0 mt-3 font-(--serif) text-2xl" id="booking-soon-title">
            Online booking is coming soon
          </h2>
          <p className="confirm-dialog-panel__copy mx-auto mt-3 max-w-sm text-[0.85rem] leading-[1.6]">
            Booking isn&apos;t live just yet. In the meantime, browse the service
            menu or visit the studio — the front desk can help with availability.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              className="btn-pill inline-flex min-h-[44px] min-w-[140px] flex-1 items-center justify-center rounded-full border border-[rgba(212,180,92,0.45)] px-5 text-[0.88rem] font-bold tracking-[0.12em] whitespace-nowrap text-[#d5cdbf] uppercase transition-[background-color] duration-[180ms] hover:bg-[rgba(212,180,92,0.12)]"
              onClick={() => setBookingSoonOpen(false)}
              to="/visit"
            >
              Visit us
            </Link>
            <Link
              className="btn-pill inline-flex min-h-[44px] min-w-[140px] flex-1 items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--gold)] px-5 text-[0.88rem] font-bold tracking-[0.12em] whitespace-nowrap text-[#111] uppercase transition-[background-color] duration-[180ms] hover:bg-[var(--gold-bright)]"
              onClick={() => setBookingSoonOpen(false)}
              to="/services"
            >
              Browse services
            </Link>
          </div>
        </Dialog>
      )}
    </>
  )
}

export default Navbar
