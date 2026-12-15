export interface TicketDeliveryStatusProps { status: "pending" | "sent" | "failed"; }
export function TicketDeliveryStatus({ status }: TicketDeliveryStatusProps) { return <span role="status">{status}</span>; }
export default TicketDeliveryStatus;
