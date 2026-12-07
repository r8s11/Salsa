import { Link } from "react-router-dom";
import "./Breadcrumbs.css";

type Crumb = { label: string; to?: string };

export default function Breadcrumbs({ items, className = "" }: { items: Crumb[]; className?: string }) {
  return (
    <nav className={`pf-crumbs ${className}`.trim()} aria-label="Breadcrumb">
      {items.map((c, i) => {
        const current = i === items.length - 1 && !c.to;
        return (
          <span key={`${c.label}-${i}`} className="pf-crumbs__item">
            {i > 0 && <span aria-hidden="true">/</span>}
            {c.to ? (
              <Link to={c.to}>{c.label}</Link>
            ) : (
              <span aria-current={current ? "page" : undefined}>{c.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
