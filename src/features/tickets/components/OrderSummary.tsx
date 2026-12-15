import { OrderLineItem } from "./OrderLineItem";
import { FeeBreakdown } from "./FeeBreakdown";
import { FinalPriceSummary } from "./FinalPriceSummary";
export interface OrderSummaryProps { items: { name: string; quantity: number; price: number }[]; fees: { label: string; amount: number }[]; subtotal: number; feesTotal: number; discount: number; total: number; }
export function OrderSummary(p: OrderSummaryProps) { return (<div><ul>{p.items.map((i, idx) => <OrderLineItem key={idx} {...i} />)}</ul><FeeBreakdown rows={p.fees} /><FinalPriceSummary subtotal={p.subtotal} fees={p.feesTotal} discount={p.discount} total={p.total} /></div>); }
export default OrderSummary;
