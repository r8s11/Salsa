export interface CampaignSchedulePanelProps { [key: string]: unknown; }

export function CampaignSchedulePanel(props: CampaignSchedulePanelProps = {}) {
  return <div data-component="CampaignSchedulePanel">{String((props as {label?:unknown}).label ?? "CampaignSchedulePanel")}</div>;
}

export default CampaignSchedulePanel;
