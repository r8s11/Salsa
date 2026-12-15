export interface EventAcquisitionEntry {
  source: string;
  count?: (number | null);
}

export interface EventAcquisitionBreakdownProps {
  /** Supplied acquisition entries; the component does not compute totals. */
  entries?: Array<EventAcquisitionEntry>;
  /** Selected metric label; shown only when supplied. */
  metricLabel?: string | null;
  /** Reporting period; shown only when supplied. */
  reportingPeriod?: string | null;
  /** Event scope; shown only when supplied. */
  eventScope?: string | null;
  loading?: boolean;
  error?: string | null;
}

export function EventAcquisitionBreakdown({
  entries,
  metricLabel,
  reportingPeriod,
  eventScope,
  loading = false,
  error = null,
}: EventAcquisitionBreakdownProps) {
  if (loading) return <p role="status">Loading acquisition breakdown…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!entries || entries.length === 0) {
    return <p role="status">No acquisition entries supplied.</p>;
  }

  return (
    <section aria-label="Event acquisition breakdown">
      <h2>Event acquisition breakdown</h2>
      {metricLabel ? <p>Metric: {metricLabel}</p> : null}
      {reportingPeriod ? <p>Reporting period: {reportingPeriod}</p> : null}
      {eventScope ? <p>Event scope: {eventScope}</p> : null}
      <ul>
        {entries.map((entry) => (
          <li key={entry.source}>
            <strong>{entry.source}:</strong> {entry.count !== undefined && entry.count !== null ? String(entry.count) : "Not available"}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default EventAcquisitionBreakdown;
