export interface OrderLineItemProps { name: string; quantity: number; price: number; currency?: string; }
export function OrderLineItem({ name, quantity, price, currency = "USD" }: OrderLineItemProps) { return <li>{name} x{quantity} — {currency} {price.toFixed(2)}</li>; }
export default OrderLineItem;
