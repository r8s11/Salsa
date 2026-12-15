export interface PaymentMethodPanelProps { methods: string[]; selected: string | null; onSelect: (m: string) => void; }
export function PaymentMethodPanel({ methods, selected, onSelect }: PaymentMethodPanelProps) { return <div role="radiogroup">{methods.map((m) => <label key={m}><input type="radio" checked={selected === m} onChange={() => onSelect(m)} />{m}</label>)}</div>; }
export default PaymentMethodPanel;
