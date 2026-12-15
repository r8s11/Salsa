
export interface ConfirmationDialogProps {
  [key: string]: unknown;
}

export function ConfirmationDialog(props: ConfirmationDialogProps = {}) {
  return <div data-component="ConfirmationDialog">{String(props.label ?? "ConfirmationDialog")}</div>;
}

export default ConfirmationDialog;
