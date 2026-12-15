export type TicketAvailabilityState =
  | "available"
  | "limited"
  | "sold-out"
  | "not-yet-on-sale"
  | "sales-ended"
  | "unavailable";

const LABELS: Record<TicketAvailabilityState, string> = {
  available: "Available",
  limited: "Limited availability",
  "sold-out": "Sold out",
  "not-yet-on-sale": "Not yet on sale",
  "sales-ended": "Sales ended",
  unavailable: "Unavailable",
};

export interface TicketAvailabilityBadgeProps {
  state: TicketAvailabilityState | string;
  label?: string;
  detail?: string;
  size?: "compact" | "regular";
}

export function TicketAvailabilityBadge({ state, label, detail, size = "regular" }: TicketAvailabilityBadgeProps) {
  const known = state in LABELS ? (state as TicketAvailabilityState) : null;
  const text = label ?? (known ? LABELS[known] : String(state));
  return (
    <span
      className={`ticket-availability-badge ticket-availability-badge--${size}`}
      data-state={known ?? "unknown"}
      role="status"
    >
      {text}
      {detail && <span className="ticket-availability-badge__detail"> {detail}</span>}
    </span>
  );
}
export default TicketAvailabilityBadge;
