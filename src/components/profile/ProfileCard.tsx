import type { ReactNode } from "react";
import "./ProfileCard.css";

type Props = {
  children: ReactNode;
  as?: "section" | "div";
  /** filled: surface background. line: outline only. */
  variant?: "filled" | "line";
  /** Tighter padding and gap, for short key/value cards. */
  tight?: boolean;
  labelledBy?: string;
  className?: string;
};

export default function ProfileCard({
  children,
  as: Tag = "div",
  variant = "filled",
  tight = false,
  labelledBy,
  className = "",
}: Props) {
  const cls = ["pf-card", variant === "line" && "pf-card--line", tight && "pf-card--tight", className]
    .filter(Boolean)
    .join(" ");
  return (
    <Tag className={cls} aria-labelledby={labelledBy}>
      {children}
    </Tag>
  );
}
