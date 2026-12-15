export interface FeeBreakdownProps { fees: { label: string; amount: number }[]; currency?: string; }
export function FeeBreakdown({ fees, currency = "USD" }: FeeBreakdownProps) { return <ul>{fees.map((f, i) => <li key={i}>{f.label}: {currency} {f.amount.toFixed(2)}</li>)}</ul>; }
export default FeeBreakdown;
