export interface CommissionBreakdownProps { [key: string]: unknown; }

export function CommissionBreakdown(props: CommissionBreakdownProps = {}) {
  return <div data-component="CommissionBreakdown">{String((props as {label?:unknown}).label ?? "CommissionBreakdown")}</div>;
}

export default CommissionBreakdown;
