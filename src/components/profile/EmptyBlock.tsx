import type { ReactNode } from "react";
import "./EmptyBlock.css";

type Props = { icon: ReactNode; title: string; text: string };

/** Large dashed placeholder that stands in for a whole section. */
export default function EmptyBlock({ icon, title, text }: Props) {
  return (
    <div className="pf-empty-surface pf-empty">
      <span className="pf-empty__icon" aria-hidden="true">
        {icon}
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}
