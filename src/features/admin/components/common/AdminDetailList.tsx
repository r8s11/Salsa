import type { ReactNode } from "react";
import "./AdminDetailList.css";

export function AdminDetailList({ children }: { children: ReactNode }) {
  return <dl className="admin-detail-list">{children}</dl>;
}

export function AdminDetailField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="admin-detail-field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
