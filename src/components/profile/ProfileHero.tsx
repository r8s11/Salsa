import type { ReactNode } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import Breadcrumbs from "./Breadcrumbs";
import ProfileAvatar from "./ProfileAvatar";
import ProfileEyebrow from "./ProfileEyebrow";
import "./ProfileHero.css";

type Props = {
  crumbs: { label: string; to?: string }[];
  /** "Instructor · Boston & NYC" */
  eyebrow: string;
  /** Profile control only: an approved owner manages the page. */
  claimed?: boolean;
  name: string;
  titleId: string;
  tagline?: string;
  /** Up to three outbound links shown as pills. */
  pills: { key: string; label: string; href: string }[];
  /** Extra pills beside Share: the edit control, for the workspace preview. */
  actions?: ReactNode;
  shareLabel: string;
  /** The share finished: the pill shows a check instead of the outbound arrow. */
  shareDone?: boolean;
  onShare?: () => void;
  /** Under the name: where it is, the next date, the inquiry entry. */
  children?: ReactNode;
  /** Under the tagline: provenance or a caution, quieter than the tagline. */
  note?: ReactNode;
  avatar: {
    photoUrl?: string | null;
    /** CSS object-position, "x% y%"; centred when absent. */
    position?: string | null;
    initials: string;
    /** circle for people, rounded for schools and venues. */
    shape: "circle" | "rounded";
  };
};

/** Big-name header used by the instructor, school and venue pages. */
export default function ProfileHero({
  crumbs,
  eyebrow,
  claimed,
  name,
  titleId,
  tagline,
  pills,
  actions,
  shareLabel,
  shareDone = false,
  onShare,
  avatar,
  children,
  note,
}: Props) {
  return (
    <section className="pf-hero">
      <div className="pf-hero__text">
        <Breadcrumbs items={crumbs} />
        <ProfileEyebrow text={eyebrow} claimed={claimed} />
        <h1 id={titleId} className="pf-hero__name">{name}</h1>
        {children}
        {tagline && <p className="pf-hero__tagline">{tagline}</p>}
        {note && <p className="pf-hero__note">{note}</p>}
        <div className="pf-hero__pills">
          {pills.map((p) => (
            <a key={p.key} href={p.href} className="pf-hero__pill" target="_blank" rel="noopener noreferrer">
              {p.label}
            </a>
          ))}
          {actions}
          {onShare && (
            <button type="button" className="pf-hero__pill pf-hero__pill--gold" onClick={onShare}>
              {shareDone ? <Check size={14} aria-hidden="true" /> : <ArrowUpRight size={14} aria-hidden="true" />}
              {shareLabel}
            </button>
          )}
        </div>
      </div>

      <ProfileAvatar
        className={`pf-hero__avatar pf-hero__avatar--${avatar.shape}`}
        photoUrl={avatar.photoUrl}
        position={avatar.position}
        initials={avatar.initials}
        emptyClassName="pf-hero__avatar-empty"
        fetchPriority="high"
        priority
      />
    </section>
  );
}
