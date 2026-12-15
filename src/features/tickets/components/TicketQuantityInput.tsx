import { useId } from "react";

export interface TicketQuantityInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  unlimited?: boolean;
  onUnlimitedChange?: (v: boolean) => void;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  error?: string | null;
  label?: string;
  helperText?: string;
}

export function TicketQuantityInput({
  value,
  onChange,
  min = 0,
  max,
  unlimited = false,
  onUnlimitedChange,
  disabled = false,
  readOnly = false,
  loading = false,
  error = null,
  label = "Quantity",
  helperText,
}: TicketQuantityInputProps) {
  const id = useId();
  const isDisabled = disabled || loading;

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {onUnlimitedChange && (
        <label>
          <input
            type="checkbox"
            checked={unlimited}
            disabled={isDisabled || readOnly}
            onChange={(e) => onUnlimitedChange(e.target.checked)}
          />
          Unlimited
        </label>
      )}
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={unlimited ? "" : value ?? ""}
        disabled={isDisabled || unlimited}
        readOnly={readOnly}
        aria-invalid={!!error}
        placeholder={unlimited ? "Unlimited" : undefined}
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
      <span>
        {min !== undefined && `min ${min}`}
        {max !== undefined && ` / max ${max}`}
      </span>
      {helperText && !error && <p>{helperText}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export default TicketQuantityInput;