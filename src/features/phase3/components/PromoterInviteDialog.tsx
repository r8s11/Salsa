export interface PromoterInviteDialogProps { [key: string]: unknown; }

export function PromoterInviteDialog(props: PromoterInviteDialogProps = {}) {
  return <div data-component="PromoterInviteDialog">{String((props as {label?:unknown}).label ?? "PromoterInviteDialog")}</div>;
}

export default PromoterInviteDialog;
