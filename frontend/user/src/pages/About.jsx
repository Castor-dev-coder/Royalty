import { useEffect, useState } from 'react'
import Reveal from '../components/Reveal.jsx'
import SafeImage from '../components/SafeImage.jsx'
import { fetchTeam } from '../lib/api.js'
import { contactTeamHref } from '../lib/salon.js'
import './about-team.css'

// Initials placeholder for team members without a photo.
function initialsFor(member) {
  const initials = `${member.firstName?.trim()?.[0] ?? ''}${member.lastName?.trim()?.[0] ?? ''}`.toUpperCase()
  return initials || '?'
}

function fullNameFor(member) {
  return [member.firstName, member.lastName].filter(Boolean).join(' ').trim() || 'Our team'
}

function About() {
  const [team, setTeam] = useState([])
  const [teamStatus, setTeamStatus] = useState('loading') // loading | ready | empty

  // Public team roster (GET /staff/team, no auth). The card renders only the
  // team-visible fields — never personal email or phone. Contact buttons route
  // an email draft through the studio front desk instead.
  useEffect(() => {
    let stale = false
    fetchTeam().then(
      (data) => {
        if (stale) return
        const rows = data?.staff ?? []
        setTeam(rows)
        setTeamStatus(rows.length > 0 ? 'ready' : 'empty')
      },
      () => {
        if (!stale) setTeamStatus('empty')
      },
    )
    return () => {
      stale = true
    }
  }, [])

  return (
    <main className="about-page">
      <section
        aria-labelledby="about-heading"
        className="surface-paper about-hero"
        id="about"
      >
        <div className="section-shell about-hero__grid">
          <div className="about-hero__copy">
            <p className="editorial-eyebrow">Our story</p>
            <h1 className="editorial-display about-hero__title" id="about-heading">
              Crafting beauty
              {' '}<em>since 2018.</em>
            </h1>
            <Reveal>
              <p className="editorial-lede about-hero__lede">
                Founded in the heart of Caloocan City, Royalty Hair and Nails
                Studio was born from a simple vision: every person deserves to
                feel extraordinary. For over eight years, we&apos;ve been
                transforming the way our clients see themselves.
              </p>
            </Reveal>
            <p className="editorial-body about-hero__body">
              Our team of master stylists and nail technicians bring decades of
              combined expertise to every appointment. We use only premium,
              salon-grade products to ensure results that are as long-lasting
              as they are beautiful.
            </p>
            <blockquote className="story-quote about-hero__quote">
              <p>“We don&apos;t just style hair and nails — we craft confidence.”</p>
              <cite>— Founder, Royalty Hair and Nails Studio</cite>
            </blockquote>
            {/* No studio-stats endpoint exists yet, so the page makes no
                numbers-based claims. */}
          </div>

          <figure className="story-figure about-hero__figure">
            <SafeImage
              alt="Stylist curling a client's hair in the salon"
              src="/images/about/our-story.jpeg"
            />
          </figure>
        </div>
      </section>

      <section
        aria-labelledby="team-heading"
        className="editorial-section editorial-section--dark about-team"
        id="team"
      >
        <div aria-hidden="true" className="salon-lines" />
        <div aria-hidden="true" className="team-arcs" />
        <div className="section-shell about-team__header">
          <header className="editorial-section__header">
            <div className="editorial-section__header-copy">
              <p className="editorial-eyebrow">OUR TEAM</p>
              <h2 className="editorial-h2" id="team-heading">
                Meet our
                {' '}<em>team.</em>
              </h2>
            </div>
            <div className="editorial-section__header-side">
              <p className="editorial-body about-team__intro">
                Skilled. Passionate. Dedicated to your beauty. Choose a stylist,
                technician, or manager and send a note through our front desk.
              </p>
            </div>
          </header>
        </div>

        {teamStatus === 'loading' && (
          <p className="about-team__status section-shell" role="status">
            Loading our team…
          </p>
        )}
        {teamStatus === 'ready' && (
          <ul className="team-grid section-shell">
            {team.map((member) => {
              const name = fullNameFor(member)
              const photoUrl = member.photoUrl ?? member.photo ?? null
              const specialties = (member.specialties ?? []).map((specialty) => specialty.name).filter(Boolean)
              const coveredRoles = member.coveredRoles ?? []
              return (
                <li key={member.id}>
                  <article className="team-card">
                    <div className="team-card__photo">
                      {photoUrl ? (
                        <SafeImage
                          alt={name}
                          className="team-card__img"
                          src={photoUrl}
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="team-card__initials"
                        >
                          {initialsFor(member)}
                        </div>
                      )}
                    </div>
                    <div className="team-card__body">
                      <h3 className="team-card__name">{name}</h3>
                      {member.position && (
                        <p className="team-card__role">{member.position}</p>
                      )}
                      <span aria-hidden="true" className="team-card__rule" />
                      {member.bio && <p className="team-card__bio">{member.bio}</p>}
                      <div className="team-card__meta">
                        {coveredRoles.length > 0 && (
                          <p className="team-card__covers">Covers {coveredRoles.join(' · ')}</p>
                        )}
                        {specialties.length > 0 && (
                          <p className="team-card__tags">
                            {specialties.map((specialty, index) => (
                              <span key={specialty}>
                                {index > 0 && (
                                  <span className="team-card__tag-sep">
                                    {' / '}
                                  </span>
                                )}
                                {specialty}
                              </span>
                            ))}
                          </p>
                        )}
                        <a
                          aria-label={`Email the studio about ${name}`}
                          className="team-card__contact"
                          href={contactTeamHref(name, member.position)}
                          title="Opens an email draft to the studio front desk"
                        >
                          <svg aria-hidden="true" className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24">
                            <rect height="14" rx="1.5" width="18" x="3" y="5" />
                            <path d="m4 7 8 6 8-6" />
                          </svg>
                          Contact {member.firstName?.trim() || 'the team'}
                        </a>
                      </div>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
        {teamStatus === 'ready' && (
          <p className="team-contact-note">
            Messages open in your email app and go to our front desk. Mention who you would
            like to reach and we will route it; personal contact details stay private.{' '}
            <a href={contactTeamHref('the Royalty team')}>Email the front desk</a>.
          </p>
        )}
        {teamStatus === 'empty' && (
          <p className="about-team__status section-shell" role="status">
            Our team profiles are not available yet.
          </p>
        )}
      </section>
    </main>
  )
}

export default About
