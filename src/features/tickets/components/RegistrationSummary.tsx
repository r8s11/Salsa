export interface RegistrationSummaryProps {
  ticketName: string;
  quantity: number;
  /** Supplied by the parent from its authoritative order data; never computed here. */
  total?: number;
  currency?: string;
  attendeeCount?: number;
  eventDetails?: { title: string; when: string; venue?: string };
  layout?: "compact" | "expanded";
  onEdit?: () => void;
  onBack?: () => void;
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function RegistrationSummary({
  ticketName,
  quantity,
  total,
  currency = "USD",
  attendeeCount,
  eventDetails,
  layout = "compact",
  onEdit,
  onBack,
}: RegistrationSummaryProps) {
  return (
    <div role="group" aria-label="Registration summary" data-layout={layout}>
      <h3>{eventDetails?.title ?? "Your registration"}</h3>
      {eventDetails && (
        <p>
          {eventDetails.when}
          {eventDetails.venue ? ` · ${eventDetails.venue}` : ""}
        </p>
      )}
      <p>
        {ticketName} × {quantity}
      </p>
      {attendeeCount !== undefined && <p>{attendeeCount} {attendeeCount === 1 ? "attendee" : "attendees"}</p>}
      {total !== undefined && <p>Total: {formatMoney(total, currency)}</p>}
      {layout === "expanded" && (onEdit || onBack) && (
        <div>
          {onEdit && (
            <button type="button" onClick={onEdit}>
              Edit
            </button>
          )}
          {onBack && (
            <button type="button" onClick={onBack}>
              Back
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export default RegistrationSummary;
