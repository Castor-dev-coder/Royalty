import { Link } from 'react-router-dom'
import SafeImage from '../components/SafeImage.jsx'
import SalonMap from '../components/SalonMap.jsx'
import WaveDivider from '../components/WaveDivider.jsx'
import {
  SALON_ADDRESS,
  SALON_EMAIL,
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
    <main className="min-h-[calc(100vh-76px)] bg-black" id="home">
      <h1 className="sr-only">Visit Royalty Hair and Nails Studio</h1>

      <section className="relative overflow-hidden border-b border-[rgba(212,180,92,0.18)] bg-[#090909]">
        <div className="absolute inset-y-0 right-0 w-[min(52%,720px)] overflow-hidden max-[900px]:w-[70%] max-[680px]:inset-0 max-[680px]:w-full">
          <SafeImage
            alt=""
            className="block size-full object-cover object-[60%_40%] opacity-45"
            src="/images/about/our-story.jpeg"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(90deg,#090909_0%,rgba(9,9,9,0.9)_28%,rgba(9,9,9,0.22)_82%),linear-gradient(0deg,rgba(9,9,9,0.7),transparent_45%)] max-[680px]:bg-[linear-gradient(0deg,#090909_4%,rgba(9,9,9,0.85)_38%,rgba(9,9,9,0.35)_100%)]"
          />
        </div>
        <div className="relative z-[1] mx-auto w-[calc(100%-48px)] max-w-[1180px] py-14 max-[600px]:w-[calc(100%-32px)] max-[680px]:py-10">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-[11px] tracking-[0.1em] text-[#b9b2a5] uppercase">
            <Link className="text-[#b9b2a5] no-underline transition-colors hover:text-[var(--gold)]" to="/">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--gold)]">Visit &amp; contact</span>
          </nav>
          <p className="m-0 text-[11px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
            Royalty Hair &amp; Nails Studio
          </p>
          <h2 className="mt-2 mb-0 max-w-[640px] font-[var(--serif)] text-[clamp(48px,6vw,82px)] leading-[0.96] font-semibold italic text-[#f6f2ea]">
            Visit us in{' '}
            <span className="block text-[var(--gold)]">Caloocan City</span>
          </h2>
          <p className="mt-5 mb-0 max-w-[560px] text-[15px] leading-[1.8] text-[#c9c3b9]">
            Browse the service menu at home, then come by the studio. Have a question first?
            Call or email the front desk and we&apos;ll point you to the right stylist,
            technician, or manager.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              className="btn-pill inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[var(--gold)] bg-[var(--gold)] px-5 text-[12px] font-bold tracking-[0.08em] text-[#15120b] uppercase no-underline hover:bg-[var(--gold-bright)]"
              href={SALON_MAP_URL}
              rel="noreferrer"
              target="_blank"
            >
              <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
                <circle cx="12" cy="10" r="2" />
              </svg>
              Get directions
            </a>
            <a
              className="btn-pill inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[rgba(212,180,92,0.55)] bg-transparent px-5 text-[12px] font-bold tracking-[0.08em] text-[var(--gold)] uppercase no-underline hover:bg-[rgba(212,180,92,0.12)]"
              href={SALON_PHONE.href}
            >
              <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.7]" viewBox="0 0 24 24">
                <path d="M6 3h3l2 5-2 2a15 15 0 0 0 5 5l2-2 5 2v3c0 1-1 2-2 2A16 16 0 0 1 4 5c0-1 1-2 2-2Z" />
              </svg>
              Call the studio
            </a>
            <a
              className="btn-pill inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[rgba(245,242,237,0.28)] bg-transparent px-5 text-[12px] font-bold tracking-[0.08em] text-[#f5f2ed] uppercase no-underline hover:bg-white/8"
              href={contactTeamHref('the Royalty team')}
            >
              <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.7]" viewBox="0 0 24 24">
                <rect height="14" rx="1.5" width="18" x="3" y="5" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              Message the team
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-[calc(100%-48px)] max-w-[1180px] gap-5 py-10 before:col-span-full max-[600px]:w-[calc(100%-32px)] max-[680px]:py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="overflow-hidden rounded-[18px] border border-[rgba(212,180,92,0.32)] bg-(--surface)">
          <div className="border-b border-[rgba(212,180,92,0.18)] p-5 sm:p-6">
            <p className="m-0 text-[10px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
              Studio address
            </p>
            <p className="mt-2 mb-0 font-[var(--serif)] text-[clamp(26px,2.6vw,36px)] leading-tight font-semibold text-(--text)">
              {SALON_ADDRESS.line1}
            </p>
            <p className="mt-1 mb-0 text-[12px] font-semibold tracking-[0.12em] text-[var(--gold)] uppercase">
              {SALON_ADDRESS.line2}
            </p>
            <p className="mt-3 mb-0 text-[13px] leading-[1.7] text-(--muted)">
              Use the illustrated map for an at-a-glance guide, or open Google Maps for live
              directions and traffic.
            </p>
          </div>

          <ul className="m-0 flex list-none flex-col p-0">
            <li className="flex items-start gap-3 border-b border-[rgba(212,180,92,0.14)] px-5 py-4 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[rgba(212,180,92,0.35)] text-[var(--gold)]">
                <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24">
                  <path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z" />
                  <circle cx="12" cy="10" r="2" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="m-0 text-[10px] font-semibold tracking-[0.14em] text-(--muted) uppercase">Location</p>
                <p className="m-0 mt-1 text-[14px] text-(--text)">
                  {SALON_ADDRESS.line1}
                  <br />
                  {SALON_ADDRESS.line2}
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 border-b border-[rgba(212,180,92,0.14)] px-5 py-4 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[rgba(212,180,92,0.35)] text-[var(--gold)]">
                <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24">
                  <path d="M6 3h3l2 5-2 2a15 15 0 0 0 5 5l2-2 5 2v3c0 1-1 2-2 2A16 16 0 0 1 4 5c0-1 1-2 2-2Z" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="m-0 text-[10px] font-semibold tracking-[0.14em] text-(--muted) uppercase">Phone</p>
                <a className="mt-1 block text-[14px] text-(--text) no-underline hover:text-[var(--gold)]" href={SALON_PHONE.href}>
                  {SALON_PHONE.value}
                </a>
              </div>
            </li>
            <li className="flex items-start gap-3 px-5 py-4 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[rgba(212,180,92,0.35)] text-[var(--gold)]">
                <svg aria-hidden="true" className="size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]" viewBox="0 0 24 24">
                  <rect x="3" y="5" width="18" height="14" rx="1.5" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="m-0 text-[10px] font-semibold tracking-[0.14em] text-(--muted) uppercase">Email</p>
                <a className="mt-1 block break-all text-[14px] text-(--text) no-underline hover:text-[var(--gold)]" href={SALON_EMAIL.href}>
                  {SALON_EMAIL.value}
                </a>
              </div>
            </li>
          </ul>

          <div className="border-t border-[rgba(212,180,92,0.18)] p-5 sm:p-6">
            <p className="m-0 text-[10px] font-semibold tracking-[0.14em] text-(--muted) uppercase">Before you visit</p>
            <p className="m-0 mt-1.5 text-[13px] leading-[1.7] text-(--muted)">
              Online booking is closed. Call or message ahead before a long trip so the team
              can confirm today&apos;s availability for you.
            </p>
            <a
              className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-[var(--gold)] uppercase underline-offset-4 hover:underline"
              href={contactTeamHref('the Royalty team')}
            >
              Message the front desk
              <svg aria-hidden="true" className="size-3 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </a>
          </div>
        </div>

        <SalonMap />
      </section>

      <section
        aria-labelledby="contact-team-heading"
        className="salon-atmosphere relative overflow-hidden border-y border-[rgba(212,180,92,0.18)] bg-[#080808] py-12 max-[680px]:py-9"
        id="contact-team"
      >
        <div aria-hidden="true" className="salon-lines" />
        <div className="mx-auto grid w-[calc(100%-48px)] max-w-[1180px] items-center gap-8 max-[600px]:w-[calc(100%-32px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-14">
          <div>
            <span className="type-section-eyebrow text-[var(--gold)]">CONNECT WITH US</span>
            <h2
              className="type-section-heading mt-2 text-(--text)"
              id="contact-team-heading"
            >
              Talk to our team
            </h2>
            <p className="mt-4 mb-0 max-w-[540px] text-[14px] leading-[1.8] text-(--muted)">
              For a question about a service, a recent visit, or a specific stylist, nail
              technician, or manager, call the studio or send a note to our front desk. We
              route messages to the right person.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                className="btn-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--gold)] bg-[var(--gold)] px-5 text-[11px] font-bold tracking-[0.08em] text-[#15120b] uppercase no-underline hover:bg-[var(--gold-bright)]"
                href={SALON_PHONE.href}
              >
                Call the studio
              </a>
              <a
                className="btn-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[rgba(212,180,92,0.55)] px-5 text-[11px] font-bold tracking-[0.08em] text-[var(--gold)] uppercase no-underline hover:bg-[rgba(212,180,92,0.12)]"
                href={contactTeamHref('the Royalty team')}
              >
                Email the front desk
              </a>
            </div>
          </div>

          <div className="rounded-[18px] border border-[rgba(212,180,92,0.28)] bg-[linear-gradient(145deg,rgba(212,180,92,0.11),rgba(212,180,92,0.02)_60%,transparent)] p-5 sm:p-7">
            <p className="m-0 text-[10px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
              Ask for someone
            </p>
            <h3 className="mt-2 mb-0 font-[var(--serif)] text-[clamp(25px,2.4vw,34px)] leading-[1.15] font-semibold text-(--text)">
              Every profile has a contact button
            </h3>
            <p className="mt-3 mb-0 text-[13px] leading-[1.75] text-(--muted)">
              Choose a stylist, technician, or manager on our team page. Their contact button
              opens an email draft with their name already in the subject, so the front desk
              can pass it along without publishing personal contact details.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link
                className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-[var(--gold)] uppercase underline-offset-4 hover:underline"
                to="/about#team-heading"
              >
                Meet the team
                <svg aria-hidden="true" className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <a
                className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-[var(--gold)] uppercase underline-offset-4 hover:underline"
                href={contactTeamHref('the management team')}
              >
                Contact management
                <svg aria-hidden="true" className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]" viewBox="0 0 24 24">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </section>

      <WaveDivider />

      <section className="salon-atmosphere bg-[#080808] py-12 max-[680px]:py-9">
        <div aria-hidden="true" className="salon-lines" />
        <div className="mx-auto w-[calc(100%-48px)] max-w-[1180px] max-[600px]:w-[calc(100%-32px)]">
          <header className="mb-6 text-center">
            <span className="type-section-eyebrow text-[var(--gold)]">BEFORE YOU VISIT</span>
            <h2 className="type-section-heading mt-2 text-(--text)">Three easy steps</h2>
          </header>
          <ol className="m-0 grid list-none gap-3.5 p-0 md:grid-cols-3">
            {visitSteps.map((step) => (
              <li
                className="rounded-[16px] border border-[rgba(212,180,92,0.24)] bg-[linear-gradient(150deg,rgba(212,180,92,0.08),transparent_55%)] p-5"
                key={step.number}
              >
                <span className="font-[var(--serif)] text-[30px] leading-none font-semibold text-[var(--gold)]">
                  {step.number}
                </span>
                <h3 className="mt-3 mb-0 text-[16px] font-semibold text-(--text)">{step.title}</h3>
                <p className="m-0 mt-2 text-[13px] leading-[1.7] text-(--muted)">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex justify-center">
            <Link
              className="btn-pill inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--gold)] px-6 text-[13px] font-bold tracking-[0.08em] text-[#15120b] uppercase no-underline hover:bg-[var(--gold-bright)]"
              to="/services"
            >
              Browse services
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

export default Visit
