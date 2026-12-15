import type { ReactNode } from "react";

export interface PromoterProfileCardProps {
  displayName: string;
  avatarUrl?: string;
  /** The promoter's public page, shown as a link when supplied. */
  profileHref?: string;
  relationshipStatus?: string;
  programName?: string;
  eventCount?: number;
  statusSlot?: ReactNode;
  onViewProfile?: () => void;
  contextAction?: { label: string; onAction: () => void };
  variant?: "compact" | "expanded";
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function PromoterProfileCard({
  displayName,
  avatarUrl,
  profileHref,
  relationshipStatus,
  programName,
  eventCount,
  statusSlot,
  onViewProfile,
  contextAction,
  variant = "expanded",
}: PromoterProfileCardProps) {
  return (
    <article aria-label={displayName} data-variant={variant}>
      {avatarUrl ? (
        <img src={avatarUrl} alt="" width={variant === "compact" ? 32 : 48} height={variant === "compact" ? 32 : 48} />
      ) : (
        <span aria-hidden="true">{initials(displayName)}</span>
      )}
      <h3 title={displayName}>{displayName}</h3>
      {profileHref && <a href={profileHref}>Public profile</a>}
      {statusSlot}
      {relationshipStatus && <p>{relationshipStatus}</p>}
      {variant === "expanded" && (
        <>
          {programName && <p>{programName}</p>}
          {eventCount !== undefined && <p>{eventCount} assigned {eventCount === 1 ? "event" : "events"}</p>}
        </>
      )}
      {(onViewProfile || contextAction) && (
        <div>
          {onViewProfile && (
            <button type="button" onClick={onViewProfile}>
              View promoter
            </button>
          )}
          {contextAction && (
            <button type="button" onClick={contextAction.onAction}>
              {contextAction.label}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
export default PromoterProfileCard;
