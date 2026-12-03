import type { ReactNode } from "react";
import CardLabel from "./CardLabel";
import ProfileCard from "./ProfileCard";
import "./ProfileLinkCard.css";

/** The shareable address, plus the copy control and optional visit count. */
export default function ProfileLinkCard({ url, children }: { url: string; children?: ReactNode }) {
  return (
    <ProfileCard as="section" tight labelledBy="dj-url">
      <CardLabel id="dj-url">Profile link</CardLabel>
      <span className="dj-link__url">{url.replace(/^https:\/\//, "")}</span>
      {children}
    </ProfileCard>
  );
}
