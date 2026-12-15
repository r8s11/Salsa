import { useId } from "react";
export interface TicketQuantityInputProps { value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; disabled?: boolean; loading?: boolean; error?: string | null; label?: string; }
export function TicketQuantityInput({ value, onChange, min = 1, max, disabled = false, loading = false, error = null, label = "Quantity" }: TicketQuantityInputProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" min={min} max={max} value={value ?? ""} disabled={disabled || loading}
        aria-invalid={!!error} onChange={(e) => { const r = e.target.value; if (r === "") { onChange(null); return; } const n = Number(r); onChange(Number.isFinite(n) ? n : null); }} />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default TicketQuantityInput;
