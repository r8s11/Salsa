import { useEffect, useMemo, useRef, useState } from "react";
import {
  deleteScheduleEntry,
  fetchScheduleEntries,
  reorderScheduleEntries,
  type ScheduleEntry,
} from "../api/scheduleEntriesRepo";
import { findAllConflicts } from "../model/scheduleConflicts";
import "./ScheduleTimeline.css";

/**
 * The organizer's program timeline for one event, in the Listings Desk
 * language (DESIGN.md: border-only rows, state marks and agate text, no
 * nested cards). It is one component for both contexts: in create it is given
 * the event id once the draft exists, in edit it loads what is stored.
 *
 * Each row is one schedule entry, in explicit order. Reordering is keyboard
 * operable (Move up / Move down), not drag-only, and every change is written
 * through the repo scoped to this event.
 */
export default function ScheduleTimeline({
  eventId,
  disabled = false,
}: {
  /** Null while a new event has no saved draft yet. */
  eventId: string | null;
  disabled?: boolean;
}) {
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!eventId) return;
    let live = true;
    fetchScheduleEntries(eventId)
      .then((rows) => {
        if (!live) return;
        setEntries(rows);
        setStatus("ready");
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setStatus("error");
        setMessage(reason instanceof Error ? reason.message : "The schedule did not load.");
      });
    return () => {
      live = false;
    };
  }, [eventId]);

  // With no saved event there is nothing to load: derive that instead of
  // writing state from the effect.
  const shownEntries = eventId ? entries : [];
  const shownStatus = eventId ? status : "idle";

  // Stored clashes (same room, overlapping time): a warning the organizer can
  // act on, separate from a legitimately parallel track in another room.
  const conflicts = useMemo(() => findAllConflicts(entries), [entries]);

  const totalMinutes = useMemo(
    () =>
      entries.reduce((total, entry) => {
        if (!entry.ends_at) return total;
        const [sh, sm] = entry.starts_at.split(":").map(Number);
        const [eh, em] = entry.ends_at.split(":").map(Number);
        return total + Math.max(0, eh * 60 + em - (sh * 60 + sm));
      }, 0),
    [entries]
  );

  const move = async (entry: ScheduleEntry, by: -1 | 1) => {
    if (!eventId || disabled) return;
    const index = entries.findIndex((item) => item.id === entry.id);
    const target = index + by;
    if (index < 0 || target < 0 || target >= entries.length) return;
    const next = [...entries];
    [next[index], next[target]] = [next[target], next[index]];
    const previous = entries;
    setEntries(next); // optimistic: the row moves now
    setBusyId(entry.id);
    try {
      await reorderScheduleEntries(eventId, next.map((item) => item.id));
      setMessage(`Moved "${entry.title}" to position ${target + 1}.`);
    } catch (reason) {
      setEntries(previous); // put it back exactly
      setMessage(reason instanceof Error ? reason.message : "The order did not save.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (entry: ScheduleEntry) => {
    if (!eventId || disabled) return;
    setBusyId(entry.id);
    try {
      await deleteScheduleEntry(eventId, entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setMessage(`Removed "${entry.title}".`);
      headingRef.current?.focus();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The entry did not delete.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="schedule-timeline" aria-labelledby="schedule-timeline-heading">
      <header className="schedule-timeline__head">
        <h2 id="schedule-timeline-heading" ref={headingRef} tabIndex={-1}>
          Program timeline
        </h2>
        {entries.length > 0 && (
          <p className="schedule-timeline__totals">
            {entries.length} {entries.length === 1 ? "segment" : "segments"}
            {totalMinutes > 0 && ` · ${Math.round(totalMinutes / 6) / 10} h programmed`}
          </p>
        )}
      </header>

      {!eventId ? (
        <p className="schedule-timeline__note">
          Save the event draft first, then add its program here.
        </p>
      ) : shownStatus === "loading" ? (
        <p className="schedule-timeline__note" role="status">Loading the program…</p>
      ) : shownStatus === "error" ? (
        <p className="schedule-timeline__note schedule-timeline__note--error" role="alert">{message}</p>
      ) : shownEntries.length === 0 ? (
        <p className="schedule-timeline__note">
          No segments yet. Add a class, a social or a set to build the night.
        </p>
      ) : (
        <ol className="schedule-timeline__list">
          {shownEntries.map((entry, index) => (
            <li key={entry.id} className="schedule-timeline__row" data-entry={entry.id}>
              <span className="schedule-timeline__time">
                <time dateTime={`${entry.local_date}T${entry.starts_at}`}>{entry.starts_at.slice(0, 5)}</time>
                {entry.ends_at && <span aria-hidden="true"> – </span>}
                {entry.ends_at && <time dateTime={`${entry.local_date}T${entry.ends_at}`}>{entry.ends_at.slice(0, 5)}</time>}
              </span>
              <span className="schedule-timeline__body">
                <span className="schedule-timeline__title">{entry.title}</span>
                <span className="schedule-timeline__meta">
                  {[entry.kind, entry.space, entry.local_date].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="schedule-timeline__actions">
                <button
                  type="button"
                  className="schedule-timeline__action"
                  aria-label={`Move ${entry.title} up`}
                  disabled={disabled || index === 0 || busyId !== null}
                  onClick={() => void move(entry, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="schedule-timeline__action"
                  aria-label={`Move ${entry.title} down`}
                  disabled={disabled || index === shownEntries.length - 1 || busyId !== null}
                  onClick={() => void move(entry, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="schedule-timeline__action schedule-timeline__action--kill"
                  aria-label={`Remove ${entry.title}`}
                  disabled={disabled || busyId !== null}
                  onClick={() => void remove(entry)}
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}

      {conflicts.length > 0 && (
        <div className="schedule-timeline__conflicts" role="alert">
          <h3>{conflicts.length === 1 ? "1 scheduling conflict" : `${conflicts.length} scheduling conflicts`}</h3>
          <ul>
            {conflicts.map((conflict) => (
              <li key={`${conflict.entry.id}:${conflict.with.id}`}>{conflict.message}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="schedule-timeline__live" role="status" aria-live="polite">
        {message ?? ""}
      </p>
    </section>
  );
}
