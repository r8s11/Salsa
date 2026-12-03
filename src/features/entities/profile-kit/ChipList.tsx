import { Link } from "react-router-dom";
import "./ChipList.css";

export type Chip = { label: string; to?: string };

export default function ChipList({ items, label }: { items: Chip[]; label?: string }) {
  return (
    <ul className="pf-chips" aria-label={label}>
      {items.map((s) => (
        <li key={s.label}>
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
