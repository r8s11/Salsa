
export interface DuplicateScanAlertProps {
  [key: string]: unknown;
}

export function DuplicateScanAlert(props: DuplicateScanAlertProps = {}) {
  return <div data-component="DuplicateScanAlert">{String(props.label ?? "DuplicateScanAlert")}</div>;
}

export default DuplicateScanAlert;
