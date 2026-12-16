import { PromoterLeaderboardSection } from "./PromoterLeaderboardSection";

export interface PromoterBoardEntry {
  rank?: number | null;
  name: string;
  /** Selected performance metric label; value displayed beside it. */
  metricLabel?: string | null;
  metricValue?: number | null;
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
    <PromoterLeaderboardSection
      metricKey={metricKey}
      entries={entries}
      onSelectPromoter={onSelectPromoter}
    />
  );
}

export default PromoterLeaderboard;
