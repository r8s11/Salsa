import { Link } from "react-router-dom";
import "./ActionGrid.css";

export type ActionItem = {
  key: string;
  label: string;
  icon?: string;
  /** Internal route. */
  to?: string;
  /** External link, opens in a new tab. */
  href?: string;
  /** Button action. Used when neither `to` nor `href` is set. */
  onClick?: () => void;
  /** Toggle state for buttons (Follow). */
  pressed?: boolean;
};

/** Two-column grid of contact actions and social links. */
export default function ActionGrid({ items, hover = "gold" }: { items: ActionItem[]; hover?: "gold" | "red" }) {
  return (
    <div className={`pf-actions pf-actions--${hover}`}>
      {items.map((a) => {
        const inner = (
          <>
            {a.icon && <span aria-hidden="true">{a.icon}</span>} {a.label}
          </>
        );
        if (a.to)
          return (
            <Link key={a.key} to={a.to} className="pf-actions__item">
              {inner}
            </Link>
          );
        if (a.href)
          return (
            <a key={a.key} href={a.href} className="pf-actions__item" target="_blank" rel="noopener noreferrer">
              {inner}
            </a>
          );
        return (
          <button key={a.key} type="button" className="pf-actions__item" aria-pressed={a.pressed} onClick={a.onClick}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}
