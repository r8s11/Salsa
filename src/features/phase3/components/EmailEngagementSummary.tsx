export interface EmailEngagementMetric {
  label: string;
  value?: number | null;
}

export interface EmailEngagementSummaryProps {
  /** Known email metric labels, in display order. Supplied by the parent. */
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
  { key: "sent", label: "Sent" },
  { key: "delivered", label: "Delivered" },
  { key: "bounced", label: "Bounced" },
  { key: "opened", label: "Opened" },
  { key: "clicked", label: "Clicked" },
  { key: "unsubscribed", label: "Unsubscribed" },
  { key: "failed", label: "Failed" },
];

export function EmailEngagementSummary({
  metrics,
  values,
  definitions,
  reportingPeriod,
  loading = false,
  error = null,
}: EmailEngagementSummaryProps) {
  if (loading) return <p role="status">Loading email engagement summary…</p>;
  if (error) return <p role="alert">{error}</p>;

  const keys = metrics && metrics.length > 0 ? metrics.map((m) => m.key) : DEFAULT_METRICS.map((m) => m.key);
  return (
    <section aria-label="Email engagement summary">
      <h2>Email engagement summary</h2>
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

export default EmailEngagementSummary;
