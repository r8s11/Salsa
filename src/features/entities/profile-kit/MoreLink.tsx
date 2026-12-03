import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./MoreLink.css";

/** Uppercase gold "See all →" style link. */
export default function MoreLink({ to, children, className = "" }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={`pf-more ${className}`.trim()}>
      {children}
    </Link>
  );
}
