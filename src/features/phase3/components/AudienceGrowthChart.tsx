export interface AudienceGrowthSeries {
  key: string;
  label: string;
}

export interface AudienceGrowthPoint {
  date: string;
  values?: Record<string, (number | null)>;
}

export interface AudienceGrowthChartProps {
  /** Time-series points with date labels; supplied by the parent. */
  timeSeries?: Array<AudienceGrowthPoint>;
  /** Series to display; defaults to total contacts and channel-consented audience. */
  series?: Array<AudienceGrowthSeries>;
  /** Period label; shown only when supplied. */
  period?: string | null;
  /** Data freshness note; shown only when supplied. */
  freshness?: string | null;
  loading?: boolean;
  error?: string | null;
}

const DEFAULT_SERIES: Array<AudienceGrowthSeries> = [
  { key: "total_contacts", label: "Total contacts" },
  { key: "channel_consent", label: "Channel-consented audience" },
];

export function AudienceGrowthChart({
  timeSeries,
  series,
  period,
  freshness,
  loading = false,
  error = null,
}: AudienceGrowthChartProps) {
  if (loading) return <p role="status">Loading audience growth chart…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!timeSeries || timeSeries.length === 0) {
    return <p role="status">No audience growth data supplied.</p>;
  }
  const keys = series && series.length > 0 ? series.map((s) => s.key) : DEFAULT_SERIES.map((s) => s.key);

  return (
    <section aria-label="Audience growth chart">
      <h2>Audience growth</h2>
      <table>
        <caption>Supplied audience growth time series</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            {keys.map((key) => (
              <th key={key} scope="col">
                {series && series.length > 0 ? series.find((s) => s.key === key)?.label ?? key : DEFAULT_SERIES.find((s) => s.key === key)?.label ?? key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {timeSeries.map((point) => (
            <tr key={point.date}>
              <th scope="row">{point.date}</th>
              {keys.map((key) => (
                <td key={key}>{point.values?.[key] !== undefined && point.values?.[key] !== null ? String(point.values?.[key]) : "Not available"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {period ? <p>Period: {period}</p> : null}
      {freshness ? <p>Freshness: {freshness}</p> : null}
    </section>
  );
}

export default AudienceGrowthChart;
