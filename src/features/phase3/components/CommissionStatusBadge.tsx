export interface CommissionStatusBadgeProps { [key: string]: unknown; }

export function CommissionStatusBadge(props: CommissionStatusBadgeProps = {}) {
  return <div data-component="CommissionStatusBadge">{String((props as {label?:unknown}).label ?? "CommissionStatusBadge")}</div>;
}

export default CommissionStatusBadge;
