import { Link } from 'react-router-dom'

function OurStory({ image = '/images/about/our-story.jpeg' }) {
  return (
    <section className="surface-paper paper-interlude story-section" id="about">
      <span aria-hidden="true" className="ghost-word ghost-word--paper">Royalty</span>
      <div className="section-shell story-layout">
        <figure className="story-figure">
          <img
            alt="Stylist carefully curling a client's hair"
            loading="lazy"
            src={image}
          />
        </figure>

        <div className="story-copy">
          <p className="editorial-eyebrow">Our story</p>
          <h2 className="editorial-h2">
            Crafting beauty
            {' '}<em>since 2018.</em>
          </h2>
          <p className="editorial-body">
            Founded in the heart of Caloocan City, Royalty Hair and Nails Studio
            was born from a simple vision: every person deserves to feel
            extraordinary. For over eight years, we&apos;ve been transforming the
            way our clients see themselves.
          </p>
          <p className="editorial-body">
            Our team of master stylists and nail technicians bring decades of
            combined expertise to every appointment. We use only premium,
            salon-grade products to ensure results that are as long-lasting as
            they are beautiful.
          </p>
          <blockquote className="story-quote">
            <p>“We don&apos;t just style hair and nails — we craft confidence.”</p>
            <cite>— Founder, Royalty Hair and Nails Studio</cite>
          </blockquote>
          {/* No studio-stats endpoint exists yet, so the page makes no
              numbers-based claims. */}
          <Link className="text-arrow-link" to="/about">
            Meet the team
          </Link>
        </div>
      </div>
    </section>
  )
}

export default OurStory
