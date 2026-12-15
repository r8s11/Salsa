import { useEffect, useState } from "react";
import { fetchPublicSchedule, type PublicSegment } from "../api/scheduleEntriesRepo";
import "./PublicSchedule.css";

/**
 * An event's program as attendees read it: one ordered list of segments with
 * their times and rooms, grouped by day when an event spans several.
 *
 * Only approved events are visible (the row policy enforces it), and the list
 * is the mobile layout: a single column of rows, so nothing is squeezed into a
 * grid on a phone. Internal segments are never requested.
 */
export default function PublicSchedule({ eventId }: { eventId: string }) {
  const [segments, setSegments] = useState<PublicSegment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetchPublicSchedule(eventId)
      .then((rows) => {
        if (live) setSegments(rows);
      })
      .catch((reason: unknown) => {
        if (live) setError(reason instanceof Error ? reason.message : "The program could not be loaded.");
      });
    return () => {
      live = false;
    };
  }, [eventId]);

  // Nothing scheduled is not an error and is not shown as an empty section.
  if (error) return <p className="public-schedule__error" role="alert">The program could not be loaded.</p>;
  if (!segments || segments.length === 0) return null;

  const days = [...new Set(segments.map((segment) => segment.local_date))];
  return (
    <section className="public-schedule" aria-labelledby="public-schedule-heading">
      <h2 id="public-schedule-heading">Program</h2>
      {days.map((day) => (
        <div key={day} className="public-schedule__day">
          {days.length > 1 && (
            <h3 className="public-schedule__date">
              <time dateTime={day}>{day}</time>
            </h3>
          )}
          <ol className="public-schedule__list">
            {segments
              .filter((segment) => segment.local_date === day)
              .map((segment) => (
                <li key={segment.id} className="public-schedule__row">
                  <span className="public-schedule__time">
                    <time dateTime={`${segment.local_date}T${segment.starts_at}`}>{segment.starts_at.slice(0, 5)}</time>
                    {segment.ends_at && (
                      <>
                        <span aria-hidden="true"> – </span>
                        <time dateTime={`${segment.local_date}T${segment.ends_at}`}>{segment.ends_at.slice(0, 5)}</time>
                      </>
                    )}
                  </span>
                  <span className="public-schedule__body">
                    <span className="public-schedule__title">{segment.title}</span>
                    {segment.description && <span className="public-schedule__description">{segment.description}</span>}
                    {segment.space && <span className="public-schedule__space">in {segment.space}</span>}
                  </span>
                </li>
              ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
