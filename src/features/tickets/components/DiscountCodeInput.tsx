import { useId } from "react";

export type DiscountState = "idle" | "applying" | "applied" | "invalid" | "expired" | "unavailable";

export interface DiscountCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  onApply: () => void;
  onRemove?: () => void;
  state?: DiscountState;
  /** Description of the applied discount from the parent; never invented here. */
  appliedLabel?: string;
  error?: string | null;
  disabled?: boolean;
}

export function DiscountCodeInput({
  value,
  onChange,
  onApply,
  onRemove,
  state = "idle",
  appliedLabel,
  error = null,
  disabled = false,
}: DiscountCodeInputProps) {
  const id = useId();
  const codeId = `${id}-code`;
  const applied = state === "applied";
  const message =
    error ??
    (state === "invalid"
      ? "That code is not valid."
      : state === "expired"
        ? "That code has expired."
        : state === "unavailable"
          ? "That code cannot be used for this order."
          : null);
  return (
    <div>
      <label htmlFor={codeId}>Discount code</label>
      <input
        id={codeId}
        value={value}
        disabled={disabled || applied || state === "applying"}
        aria-invalid={!!message}
        aria-describedby={message ? `${codeId}-message` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {applied ? (
        <>
          {appliedLabel && <p id={`${codeId}-message`}>{appliedLabel}</p>}
          {onRemove && (
            <button type="button" disabled={disabled} onClick={onRemove}>
              Remove
            </button>
          )}
        </>
      ) : (
        <button type="button" disabled={disabled || state === "applying" || !value.trim()} onClick={onApply}>
          {state === "applying" ? "Applying…" : "Apply"}
        </button>
      )}
      {message && (
        <p id={`${codeId}-message`} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
export default DiscountCodeInput;
