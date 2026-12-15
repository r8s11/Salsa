export interface RepeatAttendeeMetricsProps {
  /** Supplied first-time attendee count. */
  firstTime?: (number | null);
  /** Supplied returning attendee count. */
  returning?: (number | null);
  /** Supplied definition of a returning attendee; shown only when supplied. */
  definition?: string | null;
  /** Event set label; shown only when supplied. */
  eventSet?: string | null;
  /** Time period label; shown only when supplied. */
  timePeriod?: string | null;
  loading?: boolean;
  error?: string | null;
}

export function RepeatAttendeeMetrics({
  firstTime,
  returning,
  definition,
  eventSet,
  timePeriod,
  loading = false,
  error = null,
}: RepeatAttendeeMetricsProps) {
  if (loading) return <p role="status">Loading repeat attendee metrics…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (firstTime === undefined && returning === undefined) {
    return <p role="status">No repeat attendee data supplied.</p>;
  }
  return (
    <section aria-label="Repeat attendee metrics">
      <h2>Repeat attendee metrics</h2>
      {firstTime !== undefined ? <p>First-time attendees: {String(firstTime)}</p> : null}
      {returning !== undefined ? <p>Returning attendees: {String(returning)}</p> : null}
      {definition ? <p>Definition: {definition}</p> : null}
      {eventSet ? <p>Event set: {eventSet}</p> : null}
      {timePeriod ? <p>Time period: {timePeriod}</p> : null}
    </section>
  );
}

export default RepeatAttendeeMetrics;
