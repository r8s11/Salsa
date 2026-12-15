import { TicketStatusBadge, type TicketStatus } from "./TicketStatusBadge";
import { TicketDetails } from "./TicketDetails";
import { TicketQRCode } from "./TicketQRCode";
import { TicketDeliveryStatus, type DeliveryStatus } from "./TicketDeliveryStatus";
import { TicketDownloadAction } from "./TicketDownloadAction";

export interface TicketCardProps {
  eventTitle: string;
  date: string;
  timeZone?: string;
  venue: string;
  status: TicketStatus | string;
  delivery?: DeliveryStatus | string;
  deliveryDestination?: string;
  qrValue: string;
  qrState?: "ready" | "expired" | "unavailable";
  ticketType?: string;
  ticketReference?: string;
  attendeeName?: string;
  entryInstructions?: string;
  layout?: "compact" | "expanded";
  onDownload?: () => void | Promise<void>;
  downloadState?: "ready" | "loading" | "success" | "failed";
  downloadHref?: string;
  onRetryDelivery?: () => void;
}

export function TicketCard({
  eventTitle,
  date,
  timeZone,
  venue,
  status,
  delivery,
  deliveryDestination,
  qrValue,
  qrState,
  ticketType,
  ticketReference,
  attendeeName,
  entryInstructions,
  layout = "expanded",
  onDownload,
  downloadState,
  downloadHref,
  onRetryDelivery,
}: TicketCardProps) {
  const usable = status === "confirmed" || status === "pending";
  return (
    <article aria-label={`Ticket for ${eventTitle}`} data-layout={layout}>
      <TicketStatusBadge status={status} compact={layout === "compact"} />
      <TicketDetails
        eventTitle={eventTitle}
        date={date}
        timeZone={timeZone}
        venue={venue}
        ticketType={ticketType}
        ticketReference={ticketReference}
        attendeeName={attendeeName}
        entryInstructions={entryInstructions}
        layout={layout}
      />
      {usable && <TicketQRCode value={qrValue} state={qrState} reference={ticketReference} />}
      {delivery && <TicketDeliveryStatus status={delivery} destination={deliveryDestination} onRetry={onRetryDelivery} />}
      {(onDownload || downloadHref) && (
        <TicketDownloadAction
          onDownload={onDownload ?? (() => {})}
          href={downloadHref}
          state={downloadState}
        />
      )}
    </article>
  );
}
export default TicketCard;
