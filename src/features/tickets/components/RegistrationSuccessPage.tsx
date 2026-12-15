import { TicketCollection, type CollectionTicket } from "./TicketCollection";

export interface RegistrationSuccessPageProps {
  /** Only a parent-confirmed registration counts; a redirect alone never does. */
  state?: "confirmed" | "pending" | "tickets-unavailable" | "retrieval-error";
  eventTitle?: string;
  eventWhen?: string;
  venue?: string;
  reference?: string;
  tickets?: CollectionTicket[];
  deliveryNote?: string;
  calendarHref?: string;
  backHref: string;
  onRetryTickets?: () => void;
}

export function RegistrationSuccessPage({
  state = "pending",
  eventTitle,
  eventWhen,
  venue,
  reference,
  tickets = [],
  deliveryNote,
  calendarHref,
  backHref,
  onRetryTickets,
}: RegistrationSuccessPageProps) {
  const confirmed = state === "confirmed";
  return (
    <main>
      <div role="status" aria-live="polite">
        <h1>
          {confirmed
            ? "You’re registered"
            : state === "pending"
              ? "We’re confirming your registration"
              : "Your registration went through, but your tickets did not load"}
        </h1>
        <p>
          {confirmed
            ? "We have your registration."
            : state === "pending"
              ? "This page updates when the confirmation arrives. It is not final yet."
              : "Nothing is lost: try loading the tickets again."}
        </p>
      </div>
      {eventTitle && (
        <section aria-label="Event">
          <h2>{eventTitle}</h2>
          {eventWhen && <p>{eventWhen}</p>}
          {venue && <p>{venue}</p>}
        </section>
      )}
      {reference && <p>Reference: {reference}</p>}
      {confirmed && tickets.length > 0 && <TicketCollection tickets={tickets} />}
      {confirmed && tickets.length === 0 && (
        <p>Your tickets will appear in your account once they are issued.</p>
      )}
      {state === "tickets-unavailable" || state === "retrieval-error" ? (
        onRetryTickets && (
          <button type="button" onClick={onRetryTickets}>
            Load my tickets again
          </button>
        )
      ) : null}
      {deliveryNote && confirmed && <p>{deliveryNote}</p>}
      <p>
        <a href={backHref}>Back to the event</a>
      </p>
      {calendarHref && confirmed && <a href={calendarHref}>Add to calendar</a>}
    </main>
  );
}
export default RegistrationSuccessPage;
