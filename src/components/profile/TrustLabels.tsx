import { BadgeCheck, ScrollText, School } from "lucide-react";
import { presentTrustLabels, type InstructorTrustLabels, type TrustLabelKind } from "@/features/entities/model/trustLabels";
import "./TrustLabels.css";

/** One icon per source, so the meaning never rests on colour alone. */
const ICONS: Record<TrustLabelKind, typeof BadgeCheck> = {
  control: BadgeCheck,
  affiliation: School,
  credential: ScrollText,
};

/**
 * Profile control, confirmed school appointment and stated training, each with
 * its own wording and a disclosure that repeats the source. Absent labels render
 * nothing: a profile without a source is not labelled at all.
 */
export default function TrustLabels({ labels, className }: { labels: InstructorTrustLabels | null | undefined; className?: string }) {
  const rows = presentTrustLabels(labels);
  if (rows.length === 0) return null;
  return (
    <ul className={["pf-trust", className].filter(Boolean).join(" ")} aria-label="What this profile shows">
      {rows.map(({ kind, label }) => {
        const Icon = ICONS[kind];
        return (
          <li key={kind} className={`pf-trust__item pf-trust__item--${kind}`}>
            <span className="pf-trust__badge">
              <Icon size={14} aria-hidden="true" />
              <span>{label.label}</span>
              {typeof label.count === "number" && label.count > 1 && <span className="pf-trust__count">{label.count}</span>}
            </span>
            <details className="pf-trust__help">
              {/* The visible words stay in the accessible name: a hidden suffix names the label instead of replacing the text. */}
              <summary className="pf-trust__help-toggle">What this means<span className="pf-trust__hidden">: {label.label}</span></summary>
              <p className="pf-trust__help-text">{label.explanation}</p>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
