export interface PromoterBoardEntry {
  rank?: (number | null);
  name: string;
  /** Selected performance metric label; value displayed beside it. */
  metricLabel?: string | null;
  metricValue?: (number | null);
  scope?: string | null;
  period?: string | null;
}

export interface PromoterLeaderboardProps {
  /** Supplied leaderboard entries; the component does not compute rankings. */
  entries?: Array<PromoterBoardEntry>;
  /** Ranking metric key; shown only when supplied. */
  metricKey?: string | null;
  /** Called when a promoter's profile is requested. */
  onSelectPromoter?: (entry: PromoterBoardEntry) => void;
  loading?: boolean;
  error?: string | null;
}

export function PromoterLeaderboard({
  entries,
  metricKey,
  onSelectPromoter,
  loading = false,
  error = null,
}: PromoterLeaderboardProps) {
  if (loading) return <p role="status">Loading leaderboard…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!entries || entries.length === 0) {
    return <p role="status">No leaderboard entries supplied.</p>;
  }

  return (
    <section aria-label="Promoter leaderboard">
      <h2>Promoter leaderboard</h2>
      {metricKey ? <p>Ranking metric: {metricKey}</p> : null}
      <table>
        <caption>Supplied promoter ranking</caption>
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Promoter</th>
            <th scope="col">Metric</th>
            <th scope="col">Scope</th>
            <th scope="col">Period</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.name}>
              <td>{entry.rank !== undefined && entry.rank !== null ? String(entry.rank) : "—"}</td>
              <td>{entry.name}</td>
              <td>{entry.metricLabel !== undefined && entry.metricLabel !== null ? entry.metricLabel : "—"}{entry.metricValue !== undefined && entry.metricValue !== null ? ` (${entry.metricValue})` : ""}</td>
              <td>{entry.scope ?? "—"}</td>
              <td>{entry.period ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {onSelectPromoter ? (
        <ul>
          {entries.map((entry) => (
            <li key={entry.name}>
              <button type="button" onClick={() => onSelectPromoter(entry)}>
                View {entry.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export default PromoterLeaderboard;
