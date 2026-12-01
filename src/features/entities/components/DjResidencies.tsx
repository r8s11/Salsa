import { Link } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import { entityHref, type DjResidency } from "../model";

function ResidencyRow({ residency }: { residency: DjResidency }) {
  const where = residency.venue.city?.replace(/-/g, " ");
  return (
    <Link className="dj-residency" to={entityHref(residency.venue)}>
      <span className="dj-residency__copy">
        <strong>{residency.venue.name}</strong>
        <span>{[residency.schedule_note, where].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="dj-residency__status" data-status={residency.status}>
        {residency.status === "ongoing" ? "Ongoing" : "Former"}
      </span>
    </Link>
  );
}

/** Verified rows were checked by an administrator; the rest are the DJ's own report. */
export function DjResidencies({ residencies, name }: { residencies: DjResidency[]; name: string }) {
  if (residencies.length === 0) return null;
  const verified = residencies.filter((item) => item.verified);
  const reported = residencies.filter((item) => !item.verified);
  return (
    <section className="dj-retro__panel dj-retro__residencies" aria-labelledby="dj-residencies">
      <h2 id="dj-residencies">{name}&rsquo;s Residencies</h2>
      {verified.length > 0 && (
        <div className="dj-residencies__group">
          <h3><BadgeCheck size={16} aria-hidden="true" /> Verified by Salsa Segura</h3>
          <ul>{verified.map((item) => <li key={item.id}><ResidencyRow residency={item} /></li>)}</ul>
        </div>
      )}
      {reported.length > 0 && (
        <div className="dj-residencies__group">
          <h3>Reported by {name}</h3>
          <p className="dj-residencies__note">Listed by the DJ. Salsa Segura has not checked these yet.</p>
          <ul>{reported.map((item) => <li key={item.id}><ResidencyRow residency={item} /></li>)}</ul>
        </div>
      )}
    </section>
  );
}
