import { Link } from "react-router-dom";
import type { Cta } from "./profileTypes";
import "./EmptyBlock.css";

type Props = { icon: string; title: string; text: string; cta?: Cta };

/** Large dashed placeholder that stands in for a whole section. */
export default function EmptyBlock({ icon, title, text, cta }: Props) {
  return (
    <div className="pf-empty">
      <span className="pf-empty__icon" aria-hidden="true">
        {icon}
      </span>
      <strong>{title}</strong>
      <p>{text}</p>
      {cta && (
        <Link to={cta.to} className="pf-btn pf-btn--ghost pf-btn--sm">
          {cta.label}
        </Link>
      )}
    </div>
  );
}
