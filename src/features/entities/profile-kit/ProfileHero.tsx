import type { ReactNode } from "react";
import Breadcrumbs from "./Breadcrumbs";
import ProfileEyebrow from "./ProfileEyebrow";
import "./ProfileHero.css";

type Props = {
  crumbs: { label: string; to?: string }[];
  /** "Instructor · Boston & NYC" */
  eyebrow: string;
  verified?: boolean;
  name: string;
  titleId: string;
  tagline?: string;
  /** Up to three outbound links shown as pills. */
  pills: { key: string; label: string; href: string }[];
  /** Extra pills beside Share: the edit control, for the workspace preview. */
  actions?: ReactNode;
  shareLabel: string;
  onShare: () => void;
  avatar: {
    photoUrl?: string | null;
    /** CSS object-position, "x% y%"; centred when absent. */
    position?: string | null;
    initials: string;
    /** circle for people, rounded for schools. */
    shape: "circle" | "rounded";
  };
};

/** Big-name header used by the instructor and school pages. */
export default function ProfileHero({
  crumbs,
  eyebrow,
  verified,
  name,
  titleId,
  tagline,
  pills,
  actions,
  shareLabel,
  onShare,
  avatar,
}: Props) {
  return (
    <section className="pf-hero">
      <div className="pf-hero__text">
        <Breadcrumbs items={crumbs} />
        <ProfileEyebrow text={eyebrow} verified={verified} />
        <h1 id={titleId} className="pf-hero__name">{name}</h1>
        {tagline && <p className="pf-hero__tagline">{tagline}</p>}
        <div className="pf-hero__pills">
          {pills.map((p) => (
            <a key={p.key} href={p.href} className="pf-hero__pill" target="_blank" rel="noopener noreferrer">
              {p.label}
            </a>
          ))}
          {actions}
          <button type="button" className="pf-hero__pill pf-hero__pill--gold" onClick={onShare}>
            ↗ {shareLabel}
          </button>
        </div>
      </div>

      <div className={`pf-hero__avatar pf-hero__avatar--${avatar.shape}`}>
        {avatar.photoUrl ? (
          <img src={avatar.photoUrl} alt={name} style={avatar.position ? { objectPosition: avatar.position } : undefined} />
        ) : (
          <div className="pf-hero__avatar-empty" aria-hidden="true">
            <span>{avatar.initials}</span>
          </div>
        )}
      </div>
    </section>
  );
}
