import type { ScheduleXEvent } from "../model/types";
import { buildComparison, COMPARE_LIMIT, type CompareFact } from "../model/eventComparison";
import "./EventCompare.css";

const ROW_LABELS: Record<CompareFact["field"], string> = {
  date: "When",
  cost: "Cost",
  style: "Style",
  venue: "Venue",
};

/**
 * Bounded side-by-side facts for up to three events (session 354). It shows
 * what is recorded and says "Not listed" for a missing fact; it never ranks
 * events, and the full event list stays visible behind it.
 */
export default function EventCompare({
  events,
  onRemove,
  onOpen,
  onClear,
}: {
  events: ScheduleXEvent[];
  onRemove: (id: ScheduleXEvent["id"]) => void;
  onOpen: (event: ScheduleXEvent) => void;
  onClear: () => void;
}) {
  if (events.length === 0) return null;
  const rows = buildComparison(events);

  return (
    <section className="event-compare" aria-labelledby="event-compare-title">
      <header className="event-compare__head">
        <h2 id="event-compare-title">Compare {rows.length === 1 ? "one night" : `${rows.length} nights`}</h2>
        <button type="button" className="event-compare__clear" onClick={onClear}>Clear</button>
      </header>
      <div className="event-compare__grid" role="table" aria-label="Event comparison">
        <div role="row" className="event-compare__row event-compare__row--titles">
          <span role="columnheader" className="event-compare__label" />
          {rows.map(({ event }) => (
            <span key={String(event.id)} role="columnheader" className="event-compare__title">
              {event.title}
            </span>
          ))}
        </div>
        {(["date", "cost", "style", "venue"] as const).map((field) => (
          <div role="row" key={field} className="event-compare__row">
            <span role="rowheader" className="event-compare__label">{ROW_LABELS[field]}</span>
            {rows.map(({ event, facts }) => {
              const value = facts.find((f) => f.field === field)!;
              return (
                <span
                  key={String(event.id)}
                  role="cell"
                  className={value.state === "known" ? "event-compare__value" : "event-compare__value event-compare__value--unknown"}
                >
                  {value.value}
                </span>
              );
            })}
          </div>
        ))}
        <div role="row" className="event-compare__row event-compare__row--actions">
          <span role="rowheader" className="event-compare__label" />
          {rows.map(({ event }) => (
            <span key={String(event.id)} role="cell" className="event-compare__actions">
              <button type="button" onClick={() => onOpen(event)}>Details</button>
              <button type="button" onClick={() => onRemove(event.id)} aria-label={`Remove ${event.title} from comparison`}>
                Remove
              </button>
            </span>
          ))}
        </div>
      </div>
      {rows.length < COMPARE_LIMIT && (
        <p className="event-compare__hint">Add up to {COMPARE_LIMIT - rows.length} more night{COMPARE_LIMIT - rows.length === 1 ? "" : "s"} to compare side by side.</p>
      )}
    </section>
  );
}
