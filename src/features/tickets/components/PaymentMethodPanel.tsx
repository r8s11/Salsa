import type { ReactNode } from "react";

export interface PaymentMethodPanelProps {
  /** Provider-owned payment UI, mounted as-is. SalsaSegura never sees card data. */
  children?: ReactNode;
  /** Methods the verified integration reports it supports; omitted until verified. */
  supportedMethods?: string[];
  state?: "loading" | "ready" | "unavailable" | "invalid" | "provider-error";
  message?: string | null;
  onRetry?: () => void;
}

export function PaymentMethodPanel({
  children,
  supportedMethods,
  state = "ready",
  message = null,
  onRetry,
}: PaymentMethodPanelProps) {
  return (
    <section aria-label="Payment">
      {state === "loading" && <p role="status">Loading payment options…</p>}
      {state === "unavailable" && (
        <div>
          <p>Payment is not available for this event right now.</p>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      )}
      {(state === "invalid" || state === "provider-error") && (
        <div role="alert">
          <p>
            {state === "invalid"
              ? "Check your payment details."
              : "The payment provider reported a problem."}
          </p>
          {message && <p>{message}</p>}
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      )}
      {state !== "unavailable" && supportedMethods && supportedMethods.length > 0 && (
        <p>Accepted: {supportedMethods.join(", ")}</p>
      )}
      {state !== "unavailable" && children}
    </section>
  );
}
export default PaymentMethodPanel;
