import type { ReactNode } from "react";
import { formatMoney } from "./OrderLineItem";

export interface CheckoutActionBarProps {
  amountDue?: number;
  currency?: string;
  label?: string;
  onConfirm?: () => void;
  onBack?: () => void;
  disabled?: boolean;
  /** The parent reports its own request is in flight; this only reflects it. */
  processing?: boolean;
  validationSummary?: string[];
  notice?: ReactNode;
  layout?: "inline" | "sticky";
}

export function CheckoutActionBar({
  amountDue,
  currency = "USD",
  label = "Confirm and pay",
  onConfirm,
  onBack,
  disabled = false,
  processing = false,
  validationSummary = [],
  notice,
  layout = "inline",
}: CheckoutActionBarProps) {
  return (
    <div data-layout={layout} className={layout === "sticky" ? "checkout-action-bar checkout-action-bar--sticky" : "checkout-action-bar"}>
      {validationSummary.length > 0 && (
        <div role="alert">
          <p>Please fix these before continuing:</p>
          <ul>
            {validationSummary.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
      )}
      {amountDue !== undefined && <p>Amount due: {formatMoney(amountDue, currency)}</p>}
      {notice && <p>{notice}</p>}
      <div>
        {onBack && (
          <button type="button" onClick={onBack} disabled={processing}>
            Back
          </button>
        )}
        <button type="button" onClick={onConfirm} disabled={disabled || processing} aria-busy={processing}>
          {processing ? "Processing…" : label}
        </button>
      </div>
    </div>
  );
}
export default CheckoutActionBar;
