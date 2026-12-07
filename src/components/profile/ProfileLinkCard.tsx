import { useId, type ReactNode } from "react";
import CardLabel from "./CardLabel";
import ProfileCard from "./ProfileCard";
import "./ProfileLinkCard.css";

/** The shareable address, plus the copy control and optional visit count. */
export default function ProfileLinkCard({ url, children }: { url: string; children?: ReactNode }) {
  // The card is not DJ-only; a fixed id would collide if two ever render.
  const headingId = useId();
  return (
    <ProfileCard as="section" tight labelledBy={headingId}>
      <CardLabel id={headingId}>Profile link</CardLabel>
      <span className="pf-link__url">{url.replace(/^https:\/\//, "")}</span>
      {children}
    </ProfileCard>
  );
}
