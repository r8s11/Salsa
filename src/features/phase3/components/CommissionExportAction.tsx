export interface CommissionExportActionProps { [key: string]: unknown; }

export function CommissionExportAction(props: CommissionExportActionProps = {}) {
  return <div data-component="CommissionExportAction">{String((props as {label?:unknown}).label ?? "CommissionExportAction")}</div>;
}

export default CommissionExportAction;
