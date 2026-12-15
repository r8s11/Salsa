import { TicketCard, type TicketCardProps } from "./TicketCard";

export interface CollectionTicket extends Omit<TicketCardProps, "layout"> {
  /** Stable identity from the parent; used as the list key. */
  id: string;
  attendeeLabel?: string;
}

export interface TicketGroup {
  key: string;
  label: string;
  tickets: CollectionTicket[];
}

export interface TicketCollectionProps {
  tickets?: CollectionTicket[];
  groups?: TicketGroup[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  layout?: "compact" | "expanded";
}

function renderTickets(tickets: CollectionTicket[], layout: "compact" | "expanded") {
  const seen = new Set<string>();
  return tickets
    .filter((ticket) => {
      if (seen.has(ticket.id)) return false;
      seen.add(ticket.id);
      return true;
    })
    .map(({ id, attendeeLabel, ...ticket }) => (
      <li key={id}>
        {attendeeLabel && <p>{attendeeLabel}</p>}
        <TicketCard {...ticket} layout={layout} />
      </li>
    ));
}

export function TicketCollection({
  tickets = [],
  groups,
  loading = false,
  error = null,
  onRetry,
  layout = "expanded",
}: TicketCollectionProps) {
  if (loading) return <p role="status">Loading your tickets…</p>;
  if (error) {
    return (
      <div role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  if (groups) {
    const nonEmpty = groups.filter((group) => group.tickets.length > 0);
    if (nonEmpty.length === 0) return <p>No tickets yet.</p>;
    return (
      <section aria-label="Your tickets">
        {nonEmpty.map((group) => (
          <section key={group.key} aria-label={group.label}>
            <h2>{group.label}</h2>
            <ul>{renderTickets(group.tickets, layout)}</ul>
          </section>
        ))}
      </section>
    );
  }
  if (tickets.length === 0) return <p>No tickets yet.</p>;
  return (
    <section aria-label="Your tickets">
      <ul>{renderTickets(tickets, layout)}</ul>
    </section>
  );
}
export default TicketCollection;
