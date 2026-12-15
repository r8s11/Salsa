export interface CommissionDetailDrawerProps { [key: string]: unknown; }

export function CommissionDetailDrawer(props: CommissionDetailDrawerProps = {}) {
  return <div data-component="CommissionDetailDrawer">{String((props as {label?:unknown}).label ?? "CommissionDetailDrawer")}</div>;
}

export default CommissionDetailDrawer;
