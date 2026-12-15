export interface CampaignAudienceSelectorProps { [key: string]: unknown; }

export function CampaignAudienceSelector(props: CampaignAudienceSelectorProps = {}) {
  return <div data-component="CampaignAudienceSelector">{String((props as {label?:unknown}).label ?? "CampaignAudienceSelector")}</div>;
}

export default CampaignAudienceSelector;
