export interface CampaignComposerProps { [key: string]: unknown; }

export function CampaignComposer(props: CampaignComposerProps = {}) {
  return <div data-component="CampaignComposer">{String((props as {label?:unknown}).label ?? "CampaignComposer")}</div>;
}

export default CampaignComposer;
