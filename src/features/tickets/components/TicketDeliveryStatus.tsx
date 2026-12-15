export type DeliveryStatus = "pending" | "leased" | "sent" | "failed" | "suppressed";

const COPY: Record<DeliveryStatus, string> = {
  pending: "Email queued",
  leased: "Email being sent",
  sent: "Email sent",
  failed: "Email could not be sent yet",
  suppressed: "Email not sent",
};

export interface TicketDeliveryStatusProps {
  /** From event_registration_notifications.status, the notification contract. */
  status: DeliveryStatus | string;
  /** Destination, only when the parent has authorized showing it. */
  destination?: string;
  /** Offered only when the parent says another attempt is available. */
  onRetry?: () => void;
}

/**
 * Email delivery only. A pending or failed email never changes whether a
 * ticket is valid, so this states the delivery fact and nothing about the ticket.
 */
export function TicketDeliveryStatus({ status, destination, onRetry }: TicketDeliveryStatusProps) {
  const known = status in COPY ? (status as DeliveryStatus) : null;
  return (
    <div role="status">
      <p>{known ? COPY[known] : "Email status not known"}</p>
      {destination && <p>Sent to {destination}</p>}
      <p>Your ticket stays valid whatever happens to this email; it is also on your ticket page.</p>
      {onRetry && (known === "failed" || known === "pending") && (
        <button type="button" onClick={onRetry}>
          Send it again
        </button>
      )}
    </div>
  );
}
export default TicketDeliveryStatus;
