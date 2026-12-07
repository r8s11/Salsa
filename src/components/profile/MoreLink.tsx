import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./MoreLink.css";

/** The one "back to the calendar" link: calendar index, same label everywhere. */
export function CalendarMoreLink({ className }: { className?: string }) {
  return (
    <MoreLink to="/calendar" className={className}>
      Full calendar →
    </MoreLink>
  );
}

/** Uppercase gold "See all →" style link. */
export default function MoreLink({ to, children, className = "" }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={`pf-more ${className}`.trim()}>
      {children}
    </Link>
  );
}
