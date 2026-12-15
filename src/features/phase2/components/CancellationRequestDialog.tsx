
export interface CancellationRequestDialogProps {
  [key: string]: unknown;
}

export function CancellationRequestDialog(props: CancellationRequestDialogProps = {}) {
  return <div data-component="CancellationRequestDialog">{String(props.label ?? "CancellationRequestDialog")}</div>;
}

export default CancellationRequestDialog;
