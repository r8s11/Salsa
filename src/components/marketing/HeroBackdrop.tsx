export interface HeroBackdropProps {
  labelArt: { title: string; meta: string } | null;
}

export function HeroBackdrop({ labelArt }: HeroBackdropProps) {
  return (
    <div className="hero-bg hero-enter" data-enter="bg" aria-hidden="true">
      <div className="hero-glow" />
      <div className="hero-vinyl hero-enter" data-enter="vinyl" aria-hidden="true">
        <div className="hero-vinyl__glow" />
        <div className="hero-vinyl__disc">
          <div className="hero-vinyl__grooves" />
          <div className="hero-vinyl__label" />
          {labelArt && (
            <svg className="hero-vinyl__print" viewBox="0 0 100 100" aria-hidden="true">
              <defs>
                <path
                  id="hero-vinyl-arc-title"
                  d="M 36.32,87.59 A 40,40 0 0 1 36.32,12.41"
                  fill="none"
                />
                <path
                  id="hero-vinyl-arc-meta"
                  d="M 32.79,74.57 A 30,30 0 0 1 32.79,25.43"
                  fill="none"
                />
              </defs>
              <text className="hero-vinyl__print-title">
                <textPath href="#hero-vinyl-arc-title" startOffset="50%" textAnchor="middle">
                  {labelArt.title}
                </textPath>
              </text>
              {labelArt.meta && (
                <text className="hero-vinyl__print-meta">
                  <textPath href="#hero-vinyl-arc-meta" startOffset="50%" textAnchor="middle">
                    {labelArt.meta}
                  </textPath>
                </text>
              )}
            </svg>
          )}
        </div>
        <div className="hero-vinyl__sheen" />
        <div className="hero-vinyl__glint" />
      </div>
    </div>
  );
}
