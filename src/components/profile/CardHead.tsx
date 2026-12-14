import type { ReactNode } from "react";
import CardLabel from "./CardLabel";

/** A card's heading row: the uppercase label, then an optional muted note on the right. */
export default function CardHead({ id, title, note }: { id: string; title: ReactNode; note?: ReactNode }) {
  return (
    <div className="pf-upcoming__head">
      <CardLabel id={id}>{title}</CardLabel>
      {note && <span className="pf-muted pf-upcoming__note">{note}</span>}
    </div>
  );
}
