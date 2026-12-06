import { Link } from 'react-router-dom'

// Shown where an account page would normally gate a signed-out visitor.
// Online booking (and accounts) are not released yet, so instead of a
// sign-in prompt the panel says so and routes people to the parts of the
// site that work today: the service menu and the studio visit page.
function BookingSoonPanel({ standalone = false, children }) {
  return (
    <section
      className={
        standalone
          ? 'mx-auto w-[min(100%-48px,1180px)] py-[58px] max-[600px]:w-[min(100%-36px,1180px)]'
          : 'w-full'
      }
    >
      <div className="flex flex-col items-start gap-4 rounded-[18px] border border-[rgba(212,180,92,0.35)] bg-[var(--card)] px-6 py-7 max-[680px]:px-5">
        <span className="type-section-eyebrow text-[var(--gold)]">
          COMING SOON
        </span>
        <h2 className="type-section-heading m-0 text-[#f6f2ea]">
          Online booking is coming soon
        </h2>
        <p className="m-0 max-w-[52ch] text-[15px] leading-[1.65] text-[#c0bbb2]">
          Accounts aren&apos;t available just yet. In the meantime, browse the
          service menu or visit the studio — the front desk can help with
          availability in person or by email.
        </p>
        <div className="mt-1.5 flex flex-wrap gap-3">
          <Link
            className="btn-pill inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--gold)] px-[1.4rem] py-[0.8rem] text-[#111] hover:bg-[var(--gold-bright)]"
            to="/services"
          >
            BROWSE SERVICES
          </Link>
          <Link
            className="btn-pill inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--gold)] bg-transparent px-[1.4rem] py-[0.8rem] text-(--text) hover:bg-[rgba(212,180,92,.14)]"
            to="/visit"
          >
            VISIT THE STUDIO
          </Link>
        </div>
        {children}
      </div>
    </section>
  )
}

export default BookingSoonPanel
