import type { ReactNode } from "react";
import "./AdminPageHeader.css";

interface AdminPageHeaderProps {
  title: ReactNode;
  /** Static sentence: what this page is for. */
  description?: string;
  /** Live page state under the description, e.g. a result tally or a record pill. */
  meta?: ReactNode;
  actions?: ReactNode;
}

export default function AdminPageHeader({
  title,
  description,
  meta,
  actions,
}: AdminPageHeaderProps) {
  return (
    <header className="admin-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {meta && <div className="admin-page-header__meta">{meta}</div>}
      </div>
      {actions && <div className="admin-page-header__actions">{actions}</div>}
    </header>
  );
}
