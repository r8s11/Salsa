export type PromoterStatus = "invited" | "applied" | "active" | "paused" | "declined" | "ended";

const LABELS: Record<PromoterStatus, { text: string; icon: string }> = {
  invited: { text: "Invited", icon: "✉" },
  applied: { text: "Application received", icon: "✎" },
  active: { text: "Active", icon: "●" },
  paused: { text: "Paused", icon: "❚❚" },
  declined: { text: "Declined", icon: "✕" },
  ended: { text: "Ended", icon: "○" },
};

export interface PromoterStatusBadgeProps {
  status: PromoterStatus | string;
  size?: "compact" | "regular";
}

export function PromoterStatusBadge({ status, size = "regular" }: PromoterStatusBadgeProps) {
  const known = status in LABELS ? (status as PromoterStatus) : null;
  return (
    <span role="status" data-status={known ?? "other"} data-size={size}>
      {known ? (
        <>
          <span aria-hidden="true">{LABELS[known].icon}</span> {LABELS[known].text}
        </>
      ) : (
        "Status not recognized"
      )}
    </span>
  );
}
export default PromoterStatusBadge;
