export interface PromoterStatusBadgeProps { [key: string]: unknown; }

export function PromoterStatusBadge(props: PromoterStatusBadgeProps = {}) {
  return <div data-component="PromoterStatusBadge">{String((props as {label?:unknown}).label ?? "PromoterStatusBadge")}</div>;
}

export default PromoterStatusBadge;
