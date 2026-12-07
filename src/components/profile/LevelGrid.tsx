import { Check } from "lucide-react";
import { LEVEL_NAMES, type Level } from "./profileTypes";
import "./LevelGrid.css";

/** Beginner / Intermediate / Advanced; no listing does not mean a level is unavailable. */
export default function LevelGrid({ levels }: { levels: Level[] }) {
  const all = LEVEL_NAMES.map((n) => levels.find((l) => l.name === n) ?? { name: n, offered: false });
  return (
    <ul className="pf-levels">
      {all.map((l) => (
        <li key={l.name} className={`pf-levels__item${l.offered ? " pf-levels__item--on" : ""}`}>
          <strong>
            {l.offered && <Check size={14} aria-hidden="true" />}
            {l.name}
          </strong>
          <span>{l.offered ? (l.note ?? "Offered") : "Not listed"}</span>
        </li>
      ))}
    </ul>
  );
}
