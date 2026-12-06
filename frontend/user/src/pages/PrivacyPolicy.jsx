// Privacy Policy for the current display-only site: no online booking or
// payments, no new accounts. Contact details come from lib/salon.js so this
// page can never drift from the footer/Visit page.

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

function PrivacyPolicy() {
  return (
    <main className="surface-paper">
      <div className="mx-auto w-[min(100%-48px,880px)] pb-24 pt-14 max-[600px]:w-[min(100%-36px,880px)]">
      <span className="type-section-eyebrow text-[var(--gold)]">Legal</span>
      <h1 className="mt-3 font-(--serif) text-[clamp(2rem,5vw,3rem)] italic text-[#f6f2ea]">
        Privacy Policy
      </h1>
      <div className="my-[18px] h-0.5 w-12 bg-[var(--gold)]" />
      <p className="text-sm text-[var(--muted)]">Last updated: December 2026</p>

      <LegalSection number="01" title="What we collect">
        <p>
          This website is an online catalogue and salon information page. Browsing it stores
          only essential browser data: your theme preference, and — if you already have an
          account with us and are signed in — a secure session token. New accounts cannot be
          created on this site right now, and the site collects no card, wallet, or online
          payment details.
        </p>
        <p>
          If you contact us by email, phone, or Facebook message, or share a review or photo
          through the studio, we keep that correspondence so the front desk can respond and
          help with your visit.
        </p>
      </LegalSection>

      <LegalSection number="02" title="How we use your information">
        <p>
          We use information to run this site, show our catalogue, team, and customer reviews,
          respond to enquiries, arrange visits at the front desk, keep the site secure, and
          understand which services visitors are interested in. We do not sell your personal
          data.
        </p>
      </LegalSection>

      <LegalSection number="03" title="Bookings and payments">
        <p>
          Online booking is not available on this site yet, and the website does not process
          payments. Appointments are arranged directly with the studio by phone, email, or in
          person, and payment for services is made at the studio.
        </p>
      </LegalSection>

      <LegalSection number="04" title="Reviews and photos you share">
        <p>
          Reviews and photos shared through the studio may be displayed publicly on this
          website together with the name and service shown on the review. Please only share
          photos you have the right to share. We may remove content that is abusive, false,
          or unrelated.
        </p>
      </LegalSection>

      <LegalSection number="05" title="Who can see your information">
        <p>
          Studio staff see the information they need to help you — for example your name and
          contact details when you message or visit us. Public pages show only catalogue,
          team, and review content. Individual staff email addresses and phone numbers are
          never published; messages go through the front desk.
        </p>
      </LegalSection>

      <LegalSection number="06" title="Third-party services">
        <p>
          Fonts are loaded from Google Fonts, and links on this site (such as Google Maps
          directions and our Facebook page) open third-party websites governed by their own
          privacy policies. We do not use advertising trackers on this site.
        </p>
      </LegalSection>

      <LegalSection number="07" title="Retention and your rights">
        <p>
          Account and review records are kept while they are needed to serve you and for
          business record-keeping. You may ask us to access, correct, or delete your personal
          data at any time — contact the front desk below. Some records may need to be kept
          where the law requires it.
        </p>
      </LegalSection>

      <LegalSection number="08" title="Security">
        <p>
          We protect information with industry-standard measures appropriate to a small salon
          website, including encrypted password storage for existing accounts, secure
          transport (HTTPS), and secure session tokens. No system is perfectly secure, so
          please tell us if you suspect misuse of your account.
        </p>
      </LegalSection>

      <LegalSection number="09" title="Changes to this policy">
        <p>
          We may update this policy from time to time — for example when online booking
          launches. Material changes will be reflected on this page with a new revision date.
        </p>
      </LegalSection>

      <LegalSection number="10" title="Contact">
        <p>
          Privacy questions can be raised with the front desk at{' '}
          <a className="underline underline-offset-2" href={SALON_EMAIL.href}>{SALON_EMAIL.value}</a>
          {' '}or {SALON_PHONE.value}, at {SALON_ADDRESS.full}, or through our{' '}
          <a className="underline underline-offset-2" href={SALON_FACEBOOK.href} rel="noreferrer" target="_blank">Facebook page</a>.
        </p>
      </LegalSection>
      </div>
    </main>
  )
}

export default PrivacyPolicy
