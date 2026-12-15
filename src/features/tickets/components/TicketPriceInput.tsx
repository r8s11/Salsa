import { useId } from "react";

export interface TicketPriceInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
  currency?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  error?: string | null;
  label?: string;
  helperText?: string;
  id?: string;
  name?: string;
}

export function TicketPriceInput({
  value,
  onChange,
  currency = "USD",
  min = 0,
  max,
  step = 0.01,
  disabled = false,
  readOnly = false,
  loading = false,
  error = null,
  label = "Price",
  helperText,
  id,
  name = "price",
}: TicketPriceInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const isDisabled = disabled || loading;

  return (
    <div className="ticket-price-input" data-loading={loading || undefined}>
      <label htmlFor={inputId}>{label}</label>
      {value === 0 && <span>Free</span>}
      <div className="ticket-price-input__field">
        <span aria-hidden="true">{currency}</span>
        <input
          id={inputId}
          name={name}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value ?? ""}
          disabled={isDisabled}
          readOnly={readOnly}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-help` : undefined}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") {
              onChange(null);
              return;
            }
            const n = Number(raw);
            onChange(Number.isFinite(n) ? n : null);
          }}
        />
        {loading && <span aria-live="polite">Loading…</span>}
      </div>
      {helperText && !error && (
        <p id={`${inputId}-help`}>{helperText}</p>
      )}
      {error && (
        <p id={`${inputId}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default TicketPriceInput;