export interface CommissionDisputePanelProps { [key: string]: unknown; }

export function CommissionDisputePanel(props: CommissionDisputePanelProps = {}) {
  return <div data-component="CommissionDisputePanel">{String((props as {label?:unknown}).label ?? "CommissionDisputePanel")}</div>;
}

export default CommissionDisputePanel;
