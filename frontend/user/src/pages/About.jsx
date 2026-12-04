import { useEffect, useState } from 'react'
import Reveal from '../components/Reveal.jsx'
import SafeImage from '../components/SafeImage.jsx'
import WaveDivider from '../components/WaveDivider.jsx'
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
    <main className="min-h-[calc(100vh-76px)] bg-black" id="home">
        <section
          aria-labelledby="about-heading"
          className="mx-auto mb-14 grid w-[calc(100%-48px)] max-w-341 grid-cols-1 items-start gap-8 pt-21.5 pb-0 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)] lg:gap-15 max-[680px]:w-[calc(100%-36px)] max-[680px]:gap-7 max-[680px]:pt-9.5 min-[1400px]:!grid-cols-[540px_700px]"
          id="about"
        >
          <div className="aspect-540/664 w-full overflow-hidden rounded-[18px]">
            <SafeImage
              alt="Stylist curling a client's hair in the salon"
              className="block size-full object-cover"
              src="/images/about/our-story.jpeg"
            />
          </div>

          <div>
            <span className="type-section-eyebrow mb-3 inline-block text-(--gold)">
              OUR STORY
            </span>
            <Reveal>
            <h1
              className="m-0 mb-8 font-serif text-[clamp(42px,3.89vw,56px)] leading-[1.2] font-semibold italic text-[#f6f2ea]"
              id="about-heading"
            >
              Crafting Beauty
              <span className="mt-1 block text-(--gold)">Since 2018</span>
            </h1>
            </Reveal>
            <p className="mb-6 font-salon text-[clamp(15.2px,1.32vw,19px)] leading-[1.8] text-[#b9b4aa]">
              Founded in the heart of Caloocan City, Royalty Hair and Nails Studio
              was born from a simple vision: every person deserves to feel
              extraordinary. For over eight years, we’ve been transforming
              the way our clients see themselves.
            </p>
            <p className="mb-6 font-salon text-[clamp(15.2px,1.32vw,19px)] leading-[1.8] text-[#b9b4aa]">
              Our team of master stylists and nail technicians bring decades of
              combined expertise to every appointment. We use only premium,
              salon-grade products to ensure results that are as long-lasting as
              they are beautiful.
            </p>
            <blockquote className="my-6 mb-13 border-l-[3px] border-(--gold) bg-[#141311] px-6.75 py-4.25">
              <p className="mb-2.25 font-serif text-[clamp(17px,1.46vw,21px)] leading-[1.4] font-medium italic text-(--gold)">
                “We don’t just style hair and nails — we craft confidence.”
              </p>
              <cite className="font-salon text-[clamp(12px,0.97vw,14px)] leading-[1.3] text-[#a7a198] not-italic">
                — Founder, Royalty Hair and Nails Studio
              </cite>
            </blockquote>
            {/* No studio-stats endpoint exists yet (FE gap) — the fabricated
                numbers were removed rather than replaced with invented ones. */}
            <p className="m-0 text-[clamp(13px,1.1vw,15px)] leading-[1.7] text-[#a7a198]" role="status">
              Studio statistics are not available yet.
            </p>
          </div>
        </section>

        <WaveDivider />
        <section
          aria-labelledby="team-heading"
          className="salon-atmosphere pb-16.5 max-[680px]:pb-12"
        >
          <div aria-hidden="true" className="salon-lines" />
          <div aria-hidden="true" className="team-arcs" />
          <header className="text-center">
            <span className="type-section-eyebrow mb-3 inline-block text-(--gold)">
              OUR TEAM
            </span>
            <h2
              className="m-0 font-serif text-[clamp(42px,5.06vw,73px)] leading-[1.05] font-semibold italic text-[#f6f2ea]"
              id="team-heading"
            >
              Meet Our <span className="text-(--gold)">Team</span>
            </h2>
            <p className="mt-5 mb-0 font-salon text-[clamp(16px,1.67vw,24px)] leading-[1.35] text-[#c8c3bb]">
              Skilled. Passionate. Dedicated to your beauty.
            </p>
          </header>

          {teamStatus === 'loading' && (
            <p className="mx-auto mt-19 max-w-[calc(100%-128px)] text-center text-[clamp(15px,1.3vw,18px)] leading-[1.7] text-[#a7a198] max-[680px]:mt-9.5 max-[680px]:max-w-[calc(100%-36px)]" role="status">
              Loading our team…
            </p>
          )}
          {teamStatus === 'ready' && (
            <ul className="team-grid mx-auto mt-19 w-[calc(100%-128px)] max-w-341 max-[680px]:mt-9.5 max-[680px]:w-[calc(100%-36px)]">
              {team.map((member) => {
                const name = fullNameFor(member)
                const specialties = (member.specialties ?? []).map((specialty) => specialty.name).filter(Boolean)
                const coveredRoles = member.coveredRoles ?? []
                return (
                  <li key={member.id}>
                    <article className="team-card">
                      <div className="team-card__photo">
                        {member.photoUrl ? (
                          <SafeImage
                            alt={name}
                            className="team-card__img"
                            src={member.photoUrl}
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
            <p className="mx-auto mt-19 max-w-[calc(100%-128px)] text-center text-[clamp(15px,1.3vw,18px)] leading-[1.7] text-[#a7a198] max-[680px]:mt-9.5 max-[680px]:max-w-[calc(100%-36px)]" role="status">
              Our team profiles are not available yet.
            </p>
          )}
        </section>
    </main>
  )
}

export default About
