export interface TicketQuantitySelectorProps { value: number; onChange: (v: number) => void; max?: number; disabled?: boolean; }
export function TicketQuantitySelector({ value, onChange, max = 10, disabled = false }: TicketQuantitySelectorProps) {
  return (
    <div role="group" aria-label="Quantity">
      <button type="button" disabled={disabled || value <= 1} onClick={() => onChange(Math.max(1, value - 1))}>-</button>
      <span>{value}</span>
      <button type="button" disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  );
}
export default TicketQuantitySelector;
