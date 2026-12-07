import NudgeLink from "./NudgeLink";
import type { Cta } from "./profileTypes";
import "./EmptyNote.css";

type Props = { title: string; text: string; cta?: Cta };

/** Compact dashed placeholder for a slot inside a card. */
export default function EmptyNote({ title, text, cta }: Props) {
  return (
    <div className="pf-empty-surface pf-empty-note">
      <strong>{title}</strong>
      <span>{text}</span>
      {cta && <NudgeLink to={cta.to}>{cta.label} →</NudgeLink>}
    </div>
  );
}
