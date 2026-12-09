import type { ReactNode } from "react";
import "./AdminSectionCard.css";

interface AdminSectionCardProps {
  /** Heading id, referenced by the section's aria-labelledby. */
  headingId: string;
  title: string;
  /** Shown after the title as "(n)". Omit for no count. */
  count?: number;
  /** Buttons opposite the heading; their presence puts the heading on a row. */
  actions?: ReactNode;
  /** Dims the card while a change is in flight. */
  busy?: boolean;
  className?: string;
  children: ReactNode;
}

/** A card on a record page: heading (with optional count and actions), then content. */
export default function AdminSectionCard({
  headingId,
  title,
  count,
  actions,
  busy,
  className,
  children,
}: AdminSectionCardProps) {
  const heading = (
    <h2 id={headingId}>
      {title}
      {count !== undefined && (
        <>
          {" "}
          <span className="admin-card__count">({count})</span>
        </>
      )}
    </h2>
  );

  return (
    <section
      className={["admin-card", className].filter(Boolean).join(" ")}
      aria-labelledby={headingId}
      aria-busy={busy || undefined}
    >
      {actions ? (
        <header className="admin-card__head">
          {heading}
          <div className="admin-card__actions">{actions}</div>
        </header>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}
