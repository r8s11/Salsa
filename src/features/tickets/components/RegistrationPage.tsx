import type { ReactNode } from "react";
import type { TicketAvailabilityState } from "./TicketAvailabilityBadge";

export interface RegistrationPageEvent {
  title: string;
  when: string;
  venue?: string;
  city?: string;
  organizer?: string;
  imageUrl?: string;
  imageAlt?: string;
}

export interface RegistrationPageProps {
  event?: RegistrationPageEvent;
  /** Supplied by the parent; the page never decides publication itself. */
  availability?: TicketAvailabilityState;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  backHref: string;
  children?: ReactNode;
}

export function RegistrationPage({
  event,
  availability = "available",
  loading = false,
  error = null,
  onRetry,
  backHref,
  children,
}: RegistrationPageProps) {
  if (loading) {
    return (
      <main aria-busy="true">
        <p role="status">Loading registration…</p>
      </main>
    );
  }
  if (error || !event) {
    return (
      <main>
        <h1>Registration isn’t available</h1>
        <p>{error ?? "This event is not taking registrations right now."}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
        <p>
          <a href={backHref}>Back to the event</a>
        </p>
      </main>
    );
  }
  const closed = availability === "sales-ended" || availability === "unavailable" || availability === "sold-out";
  return (
    <main>
      <p>Free registration</p>
      <h1>{event.title}</h1>
      <p>{event.when}</p>
      {(event.venue || event.city) && <p>{[event.venue, event.city].filter(Boolean).join(", ")}</p>}
      {event.organizer && <p>Hosted by {event.organizer}</p>}
      {event.imageUrl && <img src={event.imageUrl} alt={event.imageAlt ?? ""} />}
      {closed ? (
        <section aria-live="polite">
          <h2>{availability === "sold-out" ? "This event is full" : "Registration is closed"}</h2>
          <p>Check the event page again later.</p>
        </section>
      ) : (
        children
      )}
      <p>
        <a href={backHref}>Back to the event</a>
      </p>
    </main>
  );
}
export default RegistrationPage;
