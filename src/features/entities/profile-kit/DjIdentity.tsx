import { useState, type ReactNode } from "react";
import ProfileEyebrow from "./ProfileEyebrow";
import { initialsOf } from "./profileUtils";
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
  verified?: boolean;
  tagline?: string | null;
  /** Extra facts under the tagline: linked profile, edit control, specialties. */
  children?: ReactNode;
};

/** Square photo, eyebrow, big name and tagline at the top of the DJ page's left column. */
export default function DjIdentity({ name, titleId, headingLevel: Heading = "h1", photoUrl, photoPosition, city, verified, tagline, children }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const showPhoto = photoUrl && photoUrl !== failed;
  return (
    <header className="dj-identity">
      <div className="dj-identity__photo">
        {showPhoto ? (
          <img
            src={photoUrl}
            alt={`Portrait of ${name}`}
            style={{ objectPosition: photoPosition ?? undefined }}
            onError={() => setFailed(photoUrl)}
          />
        ) : (
          <div className="dj-identity__photo-empty" aria-hidden="true">
            <span>{initialsOf(name)}</span>
          </div>
        )}
      </div>

      <ProfileEyebrow text={`DJ${city ? ` · ${city}` : ""}`} verified={verified} />
      <Heading id={titleId} className="dj-identity__name">
        {name}
      </Heading>
      {tagline && <p className="dj-identity__tagline">{tagline}</p>}
      {children}
    </header>
  );
}
