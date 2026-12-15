
export interface WaitlistInvitationDialogProps {
  [key: string]: unknown;
}

export function WaitlistInvitationDialog(props: WaitlistInvitationDialogProps = {}) {
  return <div data-component="WaitlistInvitationDialog">{String(props.label ?? "WaitlistInvitationDialog")}</div>;
}

export default WaitlistInvitationDialog;
