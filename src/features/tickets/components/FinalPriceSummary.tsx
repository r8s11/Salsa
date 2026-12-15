export interface FinalPriceSummaryProps { subtotal: number; fees: number; discount: number; total: number; currency?: string; }
export function FinalPriceSummary(p: FinalPriceSummaryProps) { const c = p.currency ?? "USD"; return <div><p>Subtotal {c} {p.subtotal.toFixed(2)}</p><p>Fees {c} {p.fees.toFixed(2)}</p><p>Discount -{c} {p.discount.toFixed(2)}</p><p>Total {c} {p.total.toFixed(2)}</p></div>; }
export default FinalPriceSummary;
