import type { PromoterBoardEntry } from "./PromoterLeaderboard";

export interface PromoterLeaderboardSectionProps {
  metricKey: string | null | undefined;
  entries: PromoterBoardEntry[];
  onSelectPromoter: ((entry: PromoterBoardEntry) => void) | undefined;
}

export function PromoterLeaderboardSection({
  metricKey,
  entries,
  onSelectPromoter,
}: PromoterLeaderboardSectionProps) {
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
              <td>
                {entry.metricLabel !== undefined && entry.metricLabel !== null
                  ? entry.metricLabel
                  : "—"}
                {entry.metricValue !== undefined && entry.metricValue !== null
                  ? ` (${entry.metricValue})`
                  : ""}
              </td>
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
