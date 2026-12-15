export interface ClickStats {
  /** The parent's formatted totals. Nothing here is computed. */
  totalClicks?: string;
  uniqueClicks?: string;
  period?: string;
  trend?: { direction: "up" | "down" | "flat"; text: string };
  definitions?: string[];
  /** Set by the parent when it knows figures are not available. */
  noData?: boolean;
  noDataReason?: string;
}

export interface ReferralClickStatsProps {
  stats: ClickStats;
  isUnavailable?: boolean;
  unavailableReason?: string;
}

export function ReferralClickStats({ stats, isUnavailable = false, unavailableReason }: ReferralClickStatsProps) {
  if (isUnavailable) {
    return <p role="status">{unavailableReason ?? "Click figures are not available right now."}</p>;
  }
  if (stats.noData) {
    return <p role="status">{stats.noDataReason ?? "No clicks were recorded for this period."}</p>;
  }
  const rows = [
    stats.totalClicks != null && { label: "Total clicks", value: stats.totalClicks },
    stats.uniqueClicks != null && { label: "Unique clicks", value: stats.uniqueClicks },
  ].filter((r): r is { label: string; value: string } => Boolean(r));
  return (
    <section aria-label="Referral clicks">
      <h2>Referral clicks</h2>
      {stats.period && <p>Period: {stats.period}</p>}
      {rows.length === 0 ? (
        <p>No click figures were supplied.</p>
      ) : (
        <dl>
          {rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {stats.trend && (
        <p>
          Trend: {stats.trend.direction === "up" ? "▲" : stats.trend.direction === "down" ? "▼" : "■"} {stats.trend.text}
        </p>
      )}
      {stats.definitions && stats.definitions.length > 0 && (
        <details>
          <summary>How these are counted</summary>
          <ul>
            {stats.definitions.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
export default ReferralClickStats;
