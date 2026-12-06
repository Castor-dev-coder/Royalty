import { Link } from 'react-router-dom'
import SafeImage from '../components/SafeImage.jsx'
import SalonMap from '../components/SalonMap.jsx'
import {
  SALON_ADDRESS,
  SALON_EMAIL,
  SALON_FACEBOOK,
  SALON_INSTAGRAM,
  SALON_MAP_URL,
  SALON_PHONE,
  contactTeamHref,
} from '../lib/salon.js'

const visitSteps = [
  {
    number: '01',
    title: 'Browse the service menu',
    text: 'Compare services, prices, durations, and customer ratings before you come in.',
  },
  {
    number: '02',
    title: 'Drop by the studio',
    text: `Find us at ${SALON_ADDRESS.line1}, ${SALON_ADDRESS.line2}. The team will confirm availability and walk you through the service.`,
  },
  {
    number: '03',
    title: 'Meet your stylist',
    text: 'Tell us what you have in mind and we will match you with the right hair or nail specialist.',
  },
]

function Visit() {
  return (
    <main className="visit-page">
      <h1 className="sr-only">Visit Royalty Hair and Nails Studio</h1>

      <section className="editorial-hero editorial-hero--page">
        <SafeImage
          alt=""
          className="editorial-hero__image"
          src="/images/about/our-story.jpeg"
        />
        <div aria-hidden="true" className="editorial-hero__veil" />
        <div className="editorial-hero__content">
          <nav aria-label="Breadcrumb" className="editorial-hero__breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Visit &amp; contact</span>
          </nav>
          <p className="editorial-eyebrow">Royalty Hair &amp; Nails Studio</p>
          <h2 className="editorial-hero__title">
            Visit us in
            {' '}<em>Caloocan City</em>
          </h2>
          <p className="editorial-hero__body">
            Browse the service menu at home, then come by the studio. Have a
            question first? Email the front desk and we&apos;ll point
            you to the right stylist, technician, or manager.
          </p>
          <div className="editorial-hero__actions">
            <a
              className="btn-solid"
              href={SALON_MAP_URL}
              rel="noreferrer"
              target="_blank"
            >
              Get directions
            </a>
            {SALON_PHONE.configured && (
              <a className="btn-outline" href={SALON_PHONE.href}>
                Call the studio
              </a>
            )}
            <a className="btn-outline" href={contactTeamHref('the Royalty team')}>
              Message the team
            </a>
          </div>
        </div>
        <div className="editorial-hero__meta">
          <span>{SALON_ADDRESS.line1}</span>
          <span>{SALON_ADDRESS.line2}</span>
        </div>
      </section>

      <section className="surface-paper visit-info" aria-labelledby="visit-info-heading">
        <div className="section-shell visit-info__grid">
          <div className="visit-address">
            <p className="editorial-eyebrow">The studio</p>
            <h2 className="editorial-h2 visit-address__title" id="visit-info-heading">
              A. Walnut St.
              {' '}<em>Rainbow Village 5</em>
            </h2>
            <p className="visit-address__place">
              {SALON_ADDRESS.line1}
              <br />
              {SALON_ADDRESS.line2}
            </p>
            <p className="editorial-body visit-address__copy">
              Use the illustrated map for an at-a-glance guide, or open Google
              Maps for live directions and traffic.
            </p>

            <dl className="visit-details">
              <div>
                <dt>Location</dt>
                <dd>
                  {SALON_ADDRESS.line1}
                  <br />
                  {SALON_ADDRESS.line2}
                </dd>
              </div>
              {SALON_PHONE.configured && (
                <div>
                  <dt>Phone</dt>
                  <dd>
                    <a href={SALON_PHONE.href}>{SALON_PHONE.value}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Email</dt>
                <dd>
                  <a className="visit-details__email" href={SALON_EMAIL.href}>
                    {SALON_EMAIL.value}
                  </a>
                </dd>
              </div>
            </dl>

            <div className="visit-address__note">
              <p>
                Online booking is closed. Message ahead before a long
                trip so the team can confirm today&apos;s availability for you.
              </p>
              <a
                className="text-arrow-link"
                href={contactTeamHref('the Royalty team')}
              >
                Message the front desk
              </a>
            </div>
          </div>

          <SalonMap className="visit-map" />
        </div>
      </section>

      <section
        aria-labelledby="contact-team-heading"
        className="editorial-section editorial-section--dark visit-contact"
        id="contact-team"
      >
        <div aria-hidden="true" className="salon-lines" />
        <div className="section-shell visit-contact__grid">
          <div>
            <p className="editorial-eyebrow">Connect with us</p>
            <h2 className="editorial-h2" id="contact-team-heading">
              Talk to our
              {' '}<em>team</em>
            </h2>
            <p className="editorial-lede visit-contact__lede">
              For a question about a service, a recent visit, or a specific
              stylist, nail technician, or manager, send a
              note to our front desk. We route messages to the right person.
            </p>
            <div className="visit-contact__actions">
              {SALON_PHONE.configured && (
                <a className="btn-solid" href={SALON_PHONE.href}>
                  Call the studio
                </a>
              )}
              <a className="btn-outline" href={contactTeamHref('the Royalty team')}>
                Email the front desk
              </a>
            </div>
          </div>

          <aside className="visit-contact__card">
            <p className="editorial-eyebrow">Ask for someone</p>
            <h3 className="editorial-h3">Every profile has a contact button</h3>
            <p className="editorial-body">
              Choose a stylist, technician, or manager on our team page. Their
              contact button opens an email draft with their name already in
              the subject, so the front desk can pass it along without
              publishing personal contact details.
            </p>
            <div className="visit-contact__links">
              <Link className="text-arrow-link" to="/about#team-heading">
                Meet the team
              </Link>
              <a
                className="text-arrow-link"
                href={contactTeamHref('the management team')}
              >
                Contact management
              </a>
              <a
                className="text-arrow-link"
                href={SALON_FACEBOOK.href}
                rel="noreferrer"
                target="_blank"
              >
                Facebook
              </a>
              {SALON_INSTAGRAM && (
                <a
                  className="text-arrow-link"
                  href={SALON_INSTAGRAM.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  Instagram
                </a>
              )}
            </div>
          </aside>
        </div>
      </section>

      <section className="surface-paper visit-steps" aria-labelledby="visit-steps-heading">
        <div className="section-shell">
          <header className="visit-steps__header">
            <div>
              <p className="editorial-eyebrow">Before you visit</p>
              <h2 className="editorial-h2" id="visit-steps-heading">
                Three easy
                {' '}<em>steps.</em>
              </h2>
            </div>
            <Link className="text-arrow-link" to="/services">
              Browse services
            </Link>
          </header>
          <ol className="visit-steps__list">
            {visitSteps.map((step) => (
              <li key={step.number}>
                <span className="visit-steps__number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  )
}

export default Visit
