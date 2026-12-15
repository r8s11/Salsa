export interface CampaignPerformanceMetric {
  label: string;
  value: number | string;
}

export interface CampaignPerformanceCardProps {
  /** Channel, e.g. "email". Supplied by the parent. */
  channel?: string | null;
  /** Campaign status from the supplied data. */
  status?: string | null;
  /** Sent count and target count; omitted fields are not displayed. */
  sent?: (number | null);
  target?: (number | null);
  /** Delivery metric (distinct from engagement metrics). Supplied only when available. */
  delivery?: (number | null);
  /** Click metric (engagement). Supplied only when available. */
  clicks?: (number | null);
  /** Conversion metric (engagement). Supplied only when available. */
  conversions?: (number | null);
  /** Reporting period; shown only when supplied. */
  reportingPeriod?: string | null;
  /** Comparative values; shown only when supplied. */
  comparisons?: CampaignPerformanceMetric[];
  /** Called when a detail control is activated. */
  onDetail?: (id?: string) => void;
  loading?: boolean;
  error?: string | null;
}

export function CampaignPerformanceCard({
  channel,
  status,
  sent,
  target,
  delivery,
  clicks,
  conversions,
  reportingPeriod,
  comparisons,
  onDetail,
  loading = false,
  error = null,
}: CampaignPerformanceCardProps) {
  if (loading) return <p role="status">Loading campaign performance…</p>;
  if (error) return <p role="alert">{error}</p>;

  const metrics: Array<[string, string]> = [];
  if (channel) metrics.push(["Channel", channel]);
  if (status) metrics.push(["Status", status]);
  if (sent !== undefined) metrics.push(["Sent", String(sent)]);
  if (target !== undefined) metrics.push(["Target", String(target)]);
  if (delivery !== undefined) metrics.push(["Delivery", String(delivery)]);
  if (clicks !== undefined) metrics.push(["Clicks", String(clicks)]);
  if (conversions !== undefined) metrics.push(["Conversions", String(conversions)]);
  if (reportingPeriod) metrics.push(["Reporting period", reportingPeriod]);
  if (comparisons && comparisons.length > 0) {
    for (const comparison of comparisons) metrics.push([comparison.label, String(comparison.value)]);
  }

  return (
    <section aria-label="Campaign performance card">
      <h2>Campaign performance</h2>
      <ul>
        {metrics.map(([term, value]) => (
          <li key={term}>
            <strong>{term}:</strong> {value}
          </li>
        ))}
      </ul>
      {onDetail ? (
        <button type="button" onClick={() => onDetail()}>
          Details
        </button>
      ) : null}
    </section>
  );
}

export default CampaignPerformanceCard;
