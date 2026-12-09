import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import "./HostBackLink.css";

interface HostBackLinkProps {
  to: string;
  children: ReactNode;
  /** "muted" for record pages, "brand" for the create and edit forms. */
  tone?: "muted" | "brand";
  /** Page-level tweaks only; layout and colour come from the tone. */
  className?: string;
}

/** The one way back out of a Host sub-page. */
export default function HostBackLink({
  to,
  children,
  tone = "muted",
  className,
}: HostBackLinkProps) {
  return (
    <Link
      to={to}
      className={["host-back-link", `host-back-link--${tone}`, className].filter(Boolean).join(" ")}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      {children}
    </Link>
  );
}
