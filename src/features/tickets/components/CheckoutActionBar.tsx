export interface CheckoutActionBarProps { onBack?: () => void; onPay?: () => void; disabled?: boolean; paying?: boolean; }
export function CheckoutActionBar({ onBack, onPay, disabled = false, paying = false }: CheckoutActionBarProps) { return <div><button type="button" onClick={onBack}>Back</button><button type="button" disabled={disabled || paying} onClick={onPay}>{paying ? "Paying…" : "Pay"}</button></div>; }
export default CheckoutActionBar;
