import type { ReactNode } from "react";

export interface AudienceMetric {
  key: string;
  label: string;
  /** The parent's formatted value. */
  value: string;
  definition?: string;
}

export interface AudienceOverviewProps {
  /** Every metric the parent supplies, each labelled with what it counts. */
  metrics: AudienceMetric[];
  period?: string;
  /** Contact count and consented audience are separate supplied metrics; both must be named here. */
  nav?: ReactNode;
}

export function AudienceOverview({ metrics, period, nav }: AudienceOverviewProps) {
  return (
    <section aria-label="Audience overview">
      <h2>Your audience</h2>
      {period && <p>Period: {period}</p>}
      <p>Contacts are people you know of. Only people who opted in are a marketable audience, and attending an event does not opt someone in.</p>
      {metrics.length === 0 ? (
        <p>No audience figures were supplied.</p>
      ) : (
        <dl>
          {metrics.map((m) => (
            <div key={m.key}>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
              {m.definition && <dd>{m.definition}</dd>}
            </div>
          ))}
        </dl>
      )}
      {nav && <nav aria-label="Audience sections">{nav}</nav>}
    </section>
  );
}
export default AudienceOverview;
