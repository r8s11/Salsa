import ButtonLink from "../ui/ButtonLink";

export function AboutCtaSection() {
  return (
    <section
      className="about-chapter about-chapter--close"
      data-chapter="close"
      aria-labelledby="about-close"
    >
      <div className="about-wide about-close">
        <div className="about-close__path">
          <h2 id="about-close" data-split-words>
            <span className="about-split-source">Here to dance?</span>
          </h2>
          <p data-reveal>
            New to dancing or already on the floor, you're welcome. Find a social, a class, or a
            band this week.
          </p>
          <div data-reveal>
            <ButtonLink to="/calendar" variant="primary">
              Browse events
            </ButtonLink>
          </div>
        </div>
        <div className="about-close__path">
          <h2 data-split-words>
            <span className="about-split-source">Run a night or a school?</span>
          </h2>
          <p data-reveal>
            We're here to help your night grow. Put it on the map, or claim your school, venue, or
            DJ listing and keep it current.
          </p>
          <div className="about-close__actions" data-reveal>
            <ButtonLink to="/submit" variant="secondary">
              Submit an event
            </ButtonLink>
            <ButtonLink to="/request-listing" variant="ghost">
              Request a listing
            </ButtonLink>
            <ButtonLink to="/dance-professionals" variant="ghost">
              For dance professionals
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
