import { CalendarPlus, CalendarX, CheckCircle2, Inbox, Plus, SearchX } from "lucide-react";

export type EventsEmptyKind = "no-events" | "no-match" | "no-upcoming" | "no-pending" | "no-view";

/**
 * The list's empty states. Each says what is actually true — an empty database,
 * a filter that matches nothing, a quiet week — instead of one generic message.
 * Each also carries its own mark, so the state reads before the sentence does.
 */
export default function AdminEventsEmptyState({
  kind,
  viewLabel,
  onCreate,
  onClearFilters,
}: {
  kind: EventsEmptyKind;
  /** Names the view for `no-view`, e.g. "Archived". */
  viewLabel?: string;
  onCreate: () => void;
  onClearFilters: () => void;
}) {
  if (kind === "no-events") {
    return (
      <div className="admin-events-page__empty admin-events-page__empty--new">
        <span className="admin-events-page__empty-mark" aria-hidden="true">
          <CalendarPlus size={20} />
        </span>
        <h2>No events yet</h2>
        <p>Create the first SalsaSegura event.</p>
        <button type="button" className="admin-btn admin-btn--primary" onClick={onCreate}>
          <Plus size={16} />
          Create Event
        </button>
      </div>
    );
  }

  if (kind === "no-match") {
    return (
      <div className="admin-events-page__empty admin-events-page__empty--filtered">
        <span className="admin-events-page__empty-mark" aria-hidden="true">
          <SearchX size={20} />
        </span>
        <h2>No events match your filters.</h2>
        <p>Try adjusting your filters or clearing them.</p>
        <button type="button" className="admin-btn admin-btn--ghost" onClick={onClearFilters}>
          Clear Filters
        </button>
      </div>
    );
  }

  if (kind === "no-upcoming") {
    return (
      <div className="admin-events-page__empty admin-events-page__empty--quiet">
        <span className="admin-events-page__empty-mark" aria-hidden="true">
          <CalendarX size={20} />
        </span>
        <h2>No upcoming events</h2>
        <p>Nothing is scheduled from today onward.</p>
        <button type="button" className="admin-btn admin-btn--primary" onClick={onCreate}>
          <Plus size={16} />
          Create Event
        </button>
      </div>
    );
  }

  if (kind === "no-pending") {
    return (
      <div className="admin-events-page__empty admin-events-page__empty--clear">
        <span className="admin-events-page__empty-mark" aria-hidden="true">
          <CheckCircle2 size={20} />
        </span>
        <h2>Nothing waiting for review</h2>
        <p>Every submission has been handled.</p>
      </div>
    );
  }

  return (
    <div className="admin-events-page__empty admin-events-page__empty--filtered">
      <span className="admin-events-page__empty-mark" aria-hidden="true">
        <Inbox size={20} />
      </span>
      <h2>No {viewLabel} events</h2>
    </div>
  );
}
