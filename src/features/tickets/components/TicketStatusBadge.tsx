export interface TicketStatusBadgeProps { status: "valid" | "used" | "cancelled" | "expired"; }
export function TicketStatusBadge({ status }: TicketStatusBadgeProps) { return <span role="status">{status}</span>; }
export default TicketStatusBadge;
