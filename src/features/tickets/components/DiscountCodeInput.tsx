export interface DiscountCodeInputProps { value: string; onChange: (v: string) => void; onApply: () => void; disabled?: boolean; error?: string | null; }
export function DiscountCodeInput({ value, onChange, onApply, disabled = false, error = null }: DiscountCodeInputProps) {
  return (<div><input value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} /><button type="button" disabled={disabled} onClick={onApply}>Apply</button>{error && <p role="alert">{error}</p>}</div>);
}
export default DiscountCodeInput;
