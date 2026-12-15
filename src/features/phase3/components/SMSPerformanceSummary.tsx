export interface SMSPerformanceMetric {
  key: string;
  label: string;
}

export interface SMSPerformanceSummaryProps {
  /** Known metric labels, in display order. Supplied by the parent. */
  metrics?: Array<{ key: string; label: string }>;
  /** Supplied values keyed by metric key. */
  values?: Record<string, (number | null)>;
  /** Definitions for metric labels; shown only when supplied. */
  definitions?: Record<string, string>;
  /** Reporting period; shown only when supplied. */
  reportingPeriod?: string | null;
  loading?: boolean;
  error?: string | null;
}

const DEFAULT_METRICS: Array<{ key: string; label: string }> = [
  { key: "attempted", label: "Attempted" },
  { key: "sent", label: "Sent" },
  { key: "delivered", label: "Delivered" },
  { key: "failed", label: "Failed" },
  { key: "clicked", label: "Clicked" },
  { key: "opted_out", label: "Opted out" },
];

export function SMSPerformanceSummary({
  metrics,
  values,
  definitions,
  reportingPeriod,
  loading = false,
  error = null,
}: SMSPerformanceSummaryProps) {
  if (loading) return <p role="status">Loading SMS performance summary…</p>;
  if (error) return <p role="alert">{error}</p>;

  const keys = metrics && metrics.length > 0 ? metrics.map((m) => m.key) : DEFAULT_METRICS.map((m) => m.key);
  return (
    <section aria-label="SMS performance summary">
      <h2>SMS performance summary</h2>
      <ul>
        {keys.map((key) => {
          const label = metrics && metrics.length > 0 ? metrics.find((m) => m.key === key)?.label ?? key : DEFAULT_METRICS.find((m) => m.key === key)?.label ?? key;
          const value = values?.[key];
          const definition = definitions?.[key];
          return (
            <li key={key}>
              <strong>{label}:</strong> {value !== undefined && value !== null ? String(value) : "Not available"}
              {definition ? <span> — {definition}</span> : null}
            </li>
          );
        })}
      </ul>
      {reportingPeriod ? <p>Reporting period: {reportingPeriod}</p> : null}
    </section>
  );
}

export default SMSPerformanceSummary;
