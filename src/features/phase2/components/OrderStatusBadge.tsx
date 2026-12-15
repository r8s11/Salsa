
export interface OrderStatusBadgeProps {
  [key: string]: unknown;
}

export function OrderStatusBadge(props: OrderStatusBadgeProps = {}) {
  return <div data-component="OrderStatusBadge">{String(props.label ?? "OrderStatusBadge")}</div>;
}

export default OrderStatusBadge;
