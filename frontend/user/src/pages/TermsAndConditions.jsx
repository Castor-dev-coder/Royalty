// Terms & Conditions for the current display-only site: information about
// the studio, its services, and reviews. No online booking or payments.
// Contact details come from lib/salon.js so this page can never drift.

import { SALON_ADDRESS, SALON_EMAIL, SALON_FACEBOOK, SALON_PHONE } from '../lib/salon.js'

function LegalSection({ number, title, children }) {
  return (
    <section className="mt-9">
      <h2 className="font-(--serif) text-xl text-[#f3eee5]">
        <span className="mr-3 text-[var(--gold)]">{number}</span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[0.95rem] leading-[1.75] text-[#c0bbb2]">{children}</div>
    </section>
  )
}

function TermsAndConditions() {
  return (
    <main className="surface-paper">
      <div className="mx-auto w-[min(100%-48px,880px)] pb-24 pt-14 max-[600px]:w-[min(100%-36px,880px)]">
      <span className="type-section-eyebrow text-[var(--gold)]">Legal</span>
      <h1 className="mt-3 font-(--serif) text-[clamp(2rem,5vw,3rem)] italic text-[#f6f2ea]">
        Terms &amp; Conditions
      </h1>
      <div className="my-[18px] h-0.5 w-12 bg-[var(--gold)]" />
      <p className="text-sm text-[var(--muted)]">Last updated: December 2026</p>

      <LegalSection number="01" title="About these terms">
        <p>
          These terms govern your use of the Royalty Hair &amp; Nails Studio website. The site
          presents our services, team, and customer reviews, and helps you plan a visit. It
          does not currently take online bookings or online payments. By using this website
          you agree to these terms and to our Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection number="02" title="Visits and appointments">
        <p>
          Appointments are arranged directly with the studio — by phone, email, Facebook
          message, or in person. Availability is confirmed by the salon team; nothing on this
          website reserves a slot. Online booking will be announced here when it launches.
        </p>
      </LegalSection>

      <LegalSection number="03" title="Prices">
        <p>
          Prices are shown in Philippine pesos (PHP) from our current menu and may change
          without notice. The final price for your service is confirmed at the studio before
          it begins. Payment for services is made at the studio.
        </p>
      </LegalSection>

      <LegalSection number="04" title="Cancellations and rescheduling">
        <p>
          To cancel or reschedule, please contact the studio as early as you can — ideally at
          least 24 hours ahead — so the slot can be offered to another client. Any payment
          already made is handled by the salon team.
        </p>
      </LegalSection>

      <LegalSection number="05" title="No-shows">
        <p>
          Please let us know if you cannot make an appointment so the team can offer the slot
          to another client. Repeated no-shows may affect future appointments at the
          salon&apos;s discretion.
        </p>
      </LegalSection>

      <LegalSection number="06" title="Reviews and content">
        <p>
          Reviews displayed on this site should reflect genuine experiences. We may remove
          reviews that contain abusive, false, or unrelated content. Photos shared with a
          review may be displayed on the site — please only share photos you have the right
          to share.
        </p>
      </LegalSection>

      <LegalSection number="07" title="Accounts">
        <p>
          New accounts cannot be created on this site right now. If you already have an
          account with us, you are responsible for keeping your login details confidential
          and for activity under your account. Please keep your contact details accurate so
          the front desk can reach you about your visits.
        </p>
      </LegalSection>

      <LegalSection number="08" title="Service outcomes">
        <p>
          Our stylists and nail technicians perform services with professional care. If you
          are unhappy with a result, please tell us during or shortly after your visit so we
          can make it right.
        </p>
      </LegalSection>

      <LegalSection number="09" title="External links and content accuracy">
        <p>
          This site links to third-party services such as Google Maps and our Facebook page;
          those sites have their own terms and privacy policies. Service descriptions and
          photos are provided for guidance and may change as our menu evolves.
        </p>
      </LegalSection>

      <LegalSection number="10" title="Changes to these terms">
        <p>
          We may update these terms from time to time — for example when online booking
          launches. Material changes will be reflected on this page with a new revision date.
          Continued use of the website after a change means you accept the updated terms.
        </p>
      </LegalSection>

      <LegalSection number="11" title="Contact">
        <p>
          Questions about these terms can be raised with the front desk at{' '}
          <a className="underline underline-offset-2" href={SALON_EMAIL.href}>{SALON_EMAIL.value}</a>
          {' '}or {SALON_PHONE.value}, at {SALON_ADDRESS.full}, or through our{' '}
          <a className="underline underline-offset-2" href={SALON_FACEBOOK.href} rel="noreferrer" target="_blank">Facebook page</a>.
        </p>
      </LegalSection>
      </div>
    </main>
  )
}

export default TermsAndConditions
