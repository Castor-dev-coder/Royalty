// Terms & Conditions — linked from the sign-up consent checkboxes (opens in a
// new tab so the registration form is not lost). Draft copy: legal review and
// salon contact details are still to be confirmed before launch.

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
    <main className="mx-auto w-[min(100%-48px,880px)] pb-24 pt-14 max-[600px]:w-[min(100%-36px,880px)]">
      <span className="type-section-eyebrow text-[var(--gold)]">Legal</span>
      <h1 className="mt-3 font-(--serif) text-[clamp(2rem,5vw,3rem)] italic text-[#f6f2ea]">
        Terms &amp; Conditions
      </h1>
      <div className="my-[18px] h-0.5 w-12 bg-[var(--gold)]" />
      <p className="text-sm text-[var(--muted)]">Last updated: December 2026</p>

      <LegalSection number="01" title="About these terms">
        <p>
          These terms govern your use of the Royalty Hair &amp; Nails Studio website and the
          information and services offered through it. By creating an account you agree to
          these terms and to our Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection number="02" title="Accounts">
        <p>
          You are responsible for keeping your login credentials confidential and for all
          activity that happens under your account. Please provide accurate contact details
          — we use them to manage your account and contact you about your visits.
        </p>
      </LegalSection>

      <LegalSection number="03" title="Visits and appointments">
        <p>
          Appointments are arranged directly with the studio by phone or in person. The
          website does not take online bookings or online payments. Prices, availability,
          and appointment details are confirmed by the salon team.
        </p>
      </LegalSection>

      <LegalSection number="04" title="Prices">
        <p>
          All prices are in Philippine pesos (PHP) and include applicable taxes unless
          stated otherwise. Payment for services is made at the studio. The website does not
          process card or wallet payments.
        </p>
      </LegalSection>

      <LegalSection number="05" title="Cancellations and rescheduling">
        <p>
          To cancel or reschedule, please call the studio. Give at least 24 hours&apos; notice
          where possible so the slot can be offered to other clients. Any payment already
          made is handled by the salon team.
        </p>
      </LegalSection>

      <LegalSection number="06" title="No-shows">
        <p>
          Please let us know if you cannot make an appointment so the team can offer the slot
          to another client. Repeated no-shows may affect future appointments at the
          salon&apos;s discretion.
        </p>
      </LegalSection>

      <LegalSection number="07" title="Reviews and content">
        <p>
          Reviews displayed on the site should reflect genuine experiences. We may remove
          reviews that contain abusive, false, or unrelated content. Photos shared with a
          review may be displayed on the site.
        </p>
      </LegalSection>

      <LegalSection number="08" title="Service outcomes">
        <p>
          Our stylists and nail technicians perform services with professional care. If you
          are unhappy with a result, please tell us during or shortly after your visit so we
          can make it right.
        </p>
      </LegalSection>

      <LegalSection number="09" title="Changes to these terms">
        <p>
          We may update these terms from time to time. Material changes will be reflected on
          this page with a new revision date. Continued use of the website after a change
          means you accept the updated terms.
        </p>
      </LegalSection>

      <LegalSection number="10" title="Contact">
        <p>
          Questions about these terms can be raised at the salon front desk or through the
          contact channels listed on our About page.
        </p>
      </LegalSection>
    </main>
  )
}

export default TermsAndConditions
