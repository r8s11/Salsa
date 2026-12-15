export type MetricState = "estimated" | "pending" | "finalized";

export interface PerformanceMetric {
  key: string;
  label: string;
  /** The formatted value exactly as the parent supplies it. */
  value: string;
  definition?: string;
  state?: MetricState;
}

export interface PromoterPerformanceSummaryProps {
  metrics: PerformanceMetric[];
  period?: string;
  promoterName?: string;
  isPartial?: boolean;
}

const STATE_LABELS: Record<MetricState, string> = {
  estimated: "Estimated",
  pending: "Pending",
  finalized: "Finalized",
};

export function PromoterPerformanceSummary({ metrics, period, promoterName, isPartial = false }: PromoterPerformanceSummaryProps) {
  if (metrics.length === 0) return <p>No performance figures for this period.</p>;
  return (
    <section aria-label={promoterName ? `${promoterName} performance` : "Promoter performance"}>
      <h2>Performance</h2>
      {period && <p>Reporting period: {period}</p>}
      {isPartial && <p>Some figures are still being finalized. Each one says which.</p>}
      <table>
        <caption>Performance figures as supplied by the promoter program</caption>
        <thead>
          <tr>
            <th scope="col">Metric</th>
            <th scope="col">Value</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map((metric) => (
            <tr key={metric.key}>
              <th scope="row">
                {metric.label}
                {metric.definition && <span> — {metric.definition}</span>}
              </th>
              <td>{metric.value}</td>
              <td>{metric.state ? STATE_LABELS[metric.state] : "As provided"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
export default PromoterPerformanceSummary;
