export interface CampaignPreviewProps { [key: string]: unknown; }

export function CampaignPreview(props: CampaignPreviewProps = {}) {
  return <div data-component="CampaignPreview">{String((props as {label?:unknown}).label ?? "CampaignPreview")}</div>;
}

export default CampaignPreview;
