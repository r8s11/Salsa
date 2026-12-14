import type { ReactNode } from "react";
import CardLabel from "./CardLabel";
import ProfileCard from "./ProfileCard";

type Props = {
  /** Also the heading's id, so the card is named by its own label. */
  id: string;
  title: ReactNode;
  /** line: outline only, for side cards. filled: the kit's surface. */
  variant?: "filled" | "line";
  /** Tighter padding and gap, for short key/value cards. */
  tight?: boolean;
  className?: string;
  children?: ReactNode;
};

/** A side card whose title is its accessible name: ProfileCard plus CardLabel, wired together. */
export default function LabelledCard({ id, title, variant = "filled", tight = false, className, children }: Props) {
  return (
    <ProfileCard as="section" variant={variant} tight={tight} labelledBy={id} className={className}>
      <CardLabel id={id}>{title}</CardLabel>
      {children}
    </ProfileCard>
  );
}
