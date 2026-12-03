import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./NudgeLink.css";

/** Small gold inline link for owner prompts ("+ Add a tagline"). */
export default function NudgeLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="pf-nudge">
      {children}
    </Link>
  );
}
