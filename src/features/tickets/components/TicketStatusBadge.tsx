export type TicketStatus = "pending" | "confirmed" | "cancelled" | "expired";

const LABELS: Record<TicketStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  expired: "Expired",
};

export interface TicketStatusBadgeProps {
  /** The ticket's own lifecycle status from event_registrations.status. */
  status: TicketStatus | string;
  compact?: boolean;
}

/**
 * Ticket lifecycle only. Payment, registration and door check-in carry their
 * own states elsewhere, so this badge never speaks for them.
 */
export function TicketStatusBadge({ status, compact = false }: TicketStatusBadgeProps) {
  const known = status in LABELS ? (status as TicketStatus) : null;
  return (
    <span role="status" data-status={known ?? "other"} data-compact={compact || undefined}>
      {known ? LABELS[known] : `Status: ${String(status)}`}
    </span>
  );
}
export default TicketStatusBadge;
