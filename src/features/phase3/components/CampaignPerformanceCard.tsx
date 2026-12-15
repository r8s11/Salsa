export interface CampaignPerformanceCardProps { [key: string]: unknown; }

export function CampaignPerformanceCard(props: CampaignPerformanceCardProps = {}) {
  return <div data-component="CampaignPerformanceCard">{String((props as {label?:unknown}).label ?? "CampaignPerformanceCard")}</div>;
}

export default CampaignPerformanceCard;
