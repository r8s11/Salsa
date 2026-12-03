import { LEVEL_NAMES, type Level } from "./profileTypes";
import "./LevelGrid.css";

/** Beginner / Intermediate / Advanced cards. Missing levels render as "Not offered". */
export default function LevelGrid({ levels }: { levels: Level[] }) {
  const all = LEVEL_NAMES.map((n) => levels.find((l) => l.name === n) ?? { name: n, offered: false });
  return (
    <ul className="pf-levels">
      {all.map((l) => (
        <li key={l.name} className={`pf-levels__item${l.offered ? " pf-levels__item--on" : ""}`}>
          <strong>
            {l.offered ? "✓ " : ""}
            {l.name}
          </strong>
          <span>{l.offered ? (l.note ?? "Offered") : "Not offered"}</span>
        </li>
      ))}
    </ul>
  );
}
