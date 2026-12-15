export type CommissionStatus = "pending" | "approved" | "paid" | "disputed" | "reversed" | "declined";

const TEXT: Record<CommissionStatus, { label: string; icon: string }> = {
  pending: { label: "Commission pending", icon: "◔" },
  approved: { label: "Commission approved", icon: "✓" },
  paid: { label: "Commission paid", icon: "●" },
  disputed: { label: "Commission disputed", icon: "!" },
  reversed: { label: "Commission reversed", icon: "↺" },
  declined: { label: "Commission declined", icon: "✕" },
};

export interface CommissionStatusBadgeProps {
  status: CommissionStatus | string;
  size?: "compact" | "standard";
}

export function CommissionStatusBadge({ status, size = "standard" }: CommissionStatusBadgeProps) {
  const known = status in TEXT ? (status as CommissionStatus) : null;
  return (
    <span role="status" data-status={known ?? "other"} data-size={size} aria-label="Commission status">
      {known ? (
        <>
          <span aria-hidden="true">{TEXT[known].icon}</span> {TEXT[known].label}
        </>
      ) : (
        "Commission status not recognized"
      )}
    </span>
  );
}
export default CommissionStatusBadge;
