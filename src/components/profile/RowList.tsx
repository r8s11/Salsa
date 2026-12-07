import { Link } from "react-router-dom";
import "./RowList.css";

export type RowItem = {
  id: string;
  href: string;
  title: string;
  meta: string;
  /** Right-aligned note: a date or a cadence ("Fridays"). */
  when: string;
  /** accent: themed (DJ). muted: past items. red / gold / peach: fixed tones. */
  dot: "accent" | "muted" | "red" | "gold" | "peach";
};

/** Bordered list of linked rows with a colored dot. */
export default function RowList({ items, dense = false, label }: { items: RowItem[]; dense?: boolean; label?: string }) {
  return (
    <ul className={`pf-rows${dense ? " pf-rows--dense" : ""}`} aria-label={label}>
      {items.map((r) => (
        <li key={r.id}>
          <Link to={r.href} className="pf-rows__row">
            <span className={`pf-rows__dot pf-rows__dot--${r.dot}`} />
            <span className="pf-row-body">
              <strong>{r.title}</strong>
              <span className="pf-muted">{r.meta}</span>
            </span>
            <span className="pf-rows__when">{r.when}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
