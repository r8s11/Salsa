import type { ChangeEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { MANAGED_KINDS } from "../../../workspaces/model";
import type { PublicEntityKind } from "../../model";

/**
 * One state box for the directory surfaces: a message, an optional retry, and
 * the roles that tell assistive tech whether it is an error or just empty.
 * `action` is for a second path out (a link, a filter reset), not the retry.
 */
export function EntityDirectoryState({ message, onRetry, action, tone = "alert" }: {
  message: ReactNode;
  onRetry?: () => void;
  action?: ReactNode;
  tone?: "alert" | "empty";
}) {
  return (
    <div className={`entity-directory__state entity-directory__state--${tone}`} role={tone === "alert" ? "alert" : undefined}>
      <p>{message}</p>
      {onRetry && <button type="button" className="ui-button ui-button--secondary" onClick={onRetry}>Try again</button>}
      {action}
    </div>
  );
}

/**
 * The closing links every directory page shares: back to the cross-kind hub on
 * a typed page, and the listing request where that kind can be managed.
 */
export function EntityDirectoryFooterLinks({ kind }: { kind?: PublicEntityKind }) {
  return (
    <>
      {kind && <p className="entity-directory__all"><Link to="/discover">Search every category</Link></p>}
      {(!kind || MANAGED_KINDS.some((managed) => managed === kind)) && (
        <p className="entity-directory__all">
          <Link to={kind ? `/request-listing?kind=${kind}` : "/request-listing"}>Not listed? Request a listing</Link>
        </p>
      )}
    </>
  );
}

/** Text for screen readers only; the visual page carries the same information. */
export function VisuallyHidden({ children, className = "entity-directory__sr-status", role }: { children: ReactNode; className?: string; role?: "status" }) {
  return <p className={className} role={role}>{children}</p>;
}

/**
 * The results region every directory view renders, so a focus target and its
 * busy state stay in one place. `live` only where cards are not focused in.
 */
export function EntityDirectoryResultsRegion({ label, busy, focusable, live, children }: {
  label: string;
  busy: boolean;
  focusable?: boolean;
  live?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="entity-directory__results" aria-label={label} aria-busy={busy} aria-live={live ? "polite" : undefined} tabIndex={focusable ? -1 : undefined}>
      {children}
    </section>
  );
}

/** The page's opening block: one h1 and one sentence of orientation. */
export function EntityDirectoryIntro({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <header className="entity-directory__intro">
      <h1 id={id}>{title}</h1>
      <p>{children}</p>
    </header>
  );
}

/**
 * A labelled select for the directory filter forms, with an "All/Any" first
 * option. `hint` is helper text tied to the control with `aria-describedby`.
 */
export function DirectorySelect({ label, name, value, all, onChange, children, ariaDescription, hint, hintId, disabled, className }: {
  label: string;
  name?: string;
  value: string;
  all: string;
  onChange: (value: string) => void;
  children: ReactNode;
  ariaDescription?: string;
  hint?: ReactNode;
  hintId?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label className={className}>
      <span>{label}</span>
      <select name={name} aria-label={label} aria-description={ariaDescription} aria-describedby={hint ? hintId : undefined} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="">{all}</option>
        {children}
      </select>
      {hint && <small id={hintId}>{hint}</small>}
    </label>
  );
}

/** One radio or checkbox in a filter form; the label wraps the input. */
export function DirectoryChoice({ type = "radio", name, value, checked, onChange, children, className, title }: {
  type?: "radio" | "checkbox";
  name: string;
  value?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <label className={className} title={title}>
      <input type={type} name={name} value={value} checked={checked} onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked)} />
      {children}
    </label>
  );
}

/** The card placeholder every directory list shows while it loads. */
export function EntityDirectorySkeleton({ count = 6 }: { count?: number }) {
  return (
    <ul className="entity-directory__grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => <li key={index} className="entity-directory__skeleton" />)}
    </ul>
  );
}

/**
 * Prev/Next over the page in the URL (`?from=`). Real links by default so a
 * crawler without JavaScript can follow them; `to` builds the href and an
 * absent link is the disabled state. Pass `onPage` for in-place paging (the DJ
 * directory keeps its filters in component state, not the URL).
 */
export function EntityDirectoryPagination({ offset, pageSize, count, label = "Directory pages", total, to, onPage }: {
  offset: number;
  pageSize: number;
  count: number;
  label?: string;
  total?: number;
  to?: (from: number) => string;
  onPage?: (from: number) => void;
}) {
  const hasPrevious = offset > 0;
  const hasNext = total === undefined ? count >= pageSize : offset + pageSize < total;
  const span = total === undefined ? `Showing ${offset + 1}–${offset + count}` : `Showing ${offset + 1}–${offset + count} of ${total}`;
  const control = (direction: "Previous" | "Next", from: number, enabled: boolean) => {
    if (!enabled) return <span className="ui-button ui-button--secondary" aria-disabled="true">{direction}</span>;
    if (onPage) return <button type="button" className="ui-button ui-button--secondary" onClick={() => onPage(from)}>{direction}</button>;
    return <Link className="ui-button ui-button--secondary" rel={direction === "Previous" ? "prev" : "next"} to={to?.(from) ?? ""}>{direction}</Link>;
  };
  return (
    <nav className="entity-directory__pagination" aria-label={label}>
      {control("Previous", Math.max(0, offset - pageSize), hasPrevious)}
      <span>{span}</span>
      {control("Next", offset + pageSize, hasNext)}
    </nav>
  );
}
