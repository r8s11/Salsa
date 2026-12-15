export interface CampaignListProps { [key: string]: unknown; }

export function CampaignList(props: CampaignListProps = {}) {
  return <div data-component="CampaignList">{String((props as {label?:unknown}).label ?? "CampaignList")}</div>;
}

export default CampaignList;
