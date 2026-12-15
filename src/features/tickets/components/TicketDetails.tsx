export interface TicketDetailsProps {
  eventTitle: string;
  /** Preformatted by the parent with the event timezone; this component never parses dates. */
  date: string;
  timeZone?: string;
  venue: string;
  attendeeName?: string;
  ticketType?: string;
  ticketReference?: string;
  entryInstructions?: string;
  artworkUrl?: string;
  artworkAlt?: string;
  layout?: "compact" | "expanded";
}

export function TicketDetails({
  eventTitle,
  date,
  timeZone,
  venue,
  attendeeName,
  ticketType,
  ticketReference,
  entryInstructions,
  artworkUrl,
  artworkAlt,
  layout = "expanded",
}: TicketDetailsProps) {
  return (
    <section aria-label="Ticket details" data-layout={layout}>
      {artworkUrl && <img src={artworkUrl} alt={artworkAlt ?? ""} />}
      <h3 title={eventTitle}>{eventTitle}</h3>
      <p>
        {date}
        {timeZone ? ` (${timeZone})` : ""}
      </p>
      <p title={venue}>{venue}</p>
      {layout === "expanded" && (
        <dl>
          {attendeeName && (
            <div>
              <dt>Attendee</dt>
              <dd>{attendeeName}</dd>
            </div>
          )}
          {ticketType && (
            <div>
              <dt>Ticket</dt>
              <dd>{ticketType}</dd>
            </div>
          )}
          {ticketReference && (
            <div>
              <dt>Reference</dt>
              <dd>{ticketReference}</dd>
            </div>
          )}
        </dl>
      )}
      {entryInstructions && <p>{entryInstructions}</p>}
    </section>
  );
}
export default TicketDetails;
