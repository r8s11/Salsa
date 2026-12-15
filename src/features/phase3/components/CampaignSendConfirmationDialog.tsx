export interface CampaignSendConfirmationDialogProps { [key: string]: unknown; }

export function CampaignSendConfirmationDialog(props: CampaignSendConfirmationDialogProps = {}) {
  return <div data-component="CampaignSendConfirmationDialog">{String((props as {label?:unknown}).label ?? "CampaignSendConfirmationDialog")}</div>;
}

export default CampaignSendConfirmationDialog;
