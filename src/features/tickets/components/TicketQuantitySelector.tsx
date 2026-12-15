import type { TicketAvailabilityState } from "./TicketAvailabilityBadge";

export interface TicketQuantitySelectorProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  availability?: TicketAvailabilityState;
  limitMessage?: string;
  disabled?: boolean;
  label?: string;
}

export function TicketQuantitySelector({
  value,
  onChange,
  min = 1,
  max = 10,
  availability = "available",
  limitMessage,
  disabled = false,
  label = "Quantity",
}: TicketQuantitySelectorProps) {
  const soldOut = availability === "sold-out" || availability === "sales-ended";
  const blocked = disabled || soldOut;
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div role="group" aria-label={label}>
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={blocked || value <= min}
        onClick={() => onChange(clamp(value - 1))}
      >
        −
      </button>
      <output aria-live="polite" aria-label={`${label}: ${value}`}>
        {value}
      </output>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={blocked || value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        +
      </button>
      <p>
        {soldOut
          ? availability === "sales-ended"
            ? "Sales for this ticket have ended."
            : "This ticket is sold out."
          : `Choose ${min} to ${max}.`}
      </p>
      {limitMessage && !soldOut && <p>{limitMessage}</p>}
      <p>Your choice is not a reservation until you finish registration.</p>
    </div>
  );
}
export default TicketQuantitySelector;
