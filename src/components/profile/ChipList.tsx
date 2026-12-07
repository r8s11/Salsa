import { Link } from "react-router-dom";
import "./ChipList.css";

/** `id` is the stable key: two chips may share a label, and a label may change. */
export type Chip = { label: string; to?: string; id?: string };

export default function ChipList({ items, label }: { items: Chip[]; label?: string }) {
  return (
    <ul className="pf-chips" aria-label={label}>
      {items.map((s) => (
        <li key={s.id ?? s.to ?? s.label}>
          {s.to ? (
            <Link to={s.to} className="pf-chips__chip">
              {s.label}
            </Link>
          ) : (
            <span className="pf-chips__chip">{s.label}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
