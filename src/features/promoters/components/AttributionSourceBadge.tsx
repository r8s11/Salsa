export type AttributionSourceType = "promoter" | "instructor" | "dj" | "school" | "campaign" | "direct" | "unknown";

const SOURCE_TEXT: Record<AttributionSourceType, string> = {
  promoter: "Promoter",
  instructor: "Instructor",
  dj: "DJ",
  school: "School",
  campaign: "Campaign",
  direct: "Direct",
  unknown: "Unknown source",
};

export interface AttributionSourceBadgeProps {
  source: AttributionSourceType | string;
  /** The source's name, shown only when the viewer may see it. */
  identity?: string;
  variant?: "compact" | "expanded";
  /** The parent decides who may see identity details. */
  canViewIdentity?: boolean;
}

export function AttributionSourceBadge({ source, identity, variant = "compact", canViewIdentity = false }: AttributionSourceBadgeProps) {
  const known = source in SOURCE_TEXT ? (source as AttributionSourceType) : null;
  const label = known ? SOURCE_TEXT[known] : SOURCE_TEXT.unknown;
  const showIdentity = canViewIdentity && identity;
  return (
    <span data-source={known ?? "unknown"} data-variant={variant} title={known === "direct" ? "No referral was used" : known === "unknown" ? "The source could not be identified" : undefined}>
      {label}
      {showIdentity && variant === "expanded" && <span> · {identity}</span>}
      {!canViewIdentity && variant === "expanded" && <span> · Source details are private</span>}
    </span>
  );
}
export default AttributionSourceBadge;
