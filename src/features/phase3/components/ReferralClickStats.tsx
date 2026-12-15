export interface ReferralClickStatsProps { [key: string]: unknown; }

export function ReferralClickStats(props: ReferralClickStatsProps = {}) {
  return <div data-component="ReferralClickStats">{String((props as {label?:unknown}).label ?? "ReferralClickStats")}</div>;
}

export default ReferralClickStats;
