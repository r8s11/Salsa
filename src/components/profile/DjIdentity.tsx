import type { ReactNode } from "react";
import ProfileAvatar from "./ProfileAvatar";
import ProfileEyebrow from "./ProfileEyebrow";
import { initials } from "@/shared/utils/initials";
import "./DjIdentity.css";

type Props = {
  name: string;
  titleId: string;
  /** The workspace preview sits under its own page heading. */
  headingLevel?: "h1" | "h2";
  photoUrl?: string | null;
  /** Owner's crop, as a CSS object-position. */
  photoPosition?: string | null;
  city?: string;
  /** Profile control only, from the approved owner; never an endorsement. */
  claimed?: boolean;
  tagline?: string | null;
  /** Extra facts under the tagline: linked profile, edit control, specialties. */
  children?: ReactNode;
};

/** Square photo, eyebrow, big name and tagline at the top of the DJ page's left column. */
export default function DjIdentity({ name, titleId, headingLevel: Heading = "h1", photoUrl, photoPosition, city, claimed, tagline, children }: Props) {
  return (
    <header className="dj-identity">
      <ProfileAvatar
        className="dj-identity__photo"
        photoUrl={photoUrl}
        position={photoPosition}
        initials={initials(name)}
        emptyClassName="dj-identity__photo-empty"
        alt={`Portrait of ${name}`}
        priority
      />

      <ProfileEyebrow
        text={`DJ${city ? ` · ${city}` : ""}`}
        claimed={claimed}
        verifiedLabel="Verified"
      />
      <Heading id={titleId} className="dj-identity__name">
        {name}
      </Heading>
      {tagline && <p className="dj-identity__tagline">{tagline}</p>}
      {children}
    </header>
  );
}
