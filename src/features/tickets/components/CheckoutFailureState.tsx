export type CheckoutFailureCategory =
  | "declined"
  | "method-unavailable"
  | "session-expired"
  | "network"
  | "general";

const COPY: Record<CheckoutFailureCategory, { text: string; retry: boolean }> = {
  declined: { text: "Your payment was declined. Try another payment method, or contact your bank.", retry: true },
  "method-unavailable": { text: "That payment method is not available right now. Choose another one.", retry: true },
  "session-expired": { text: "This checkout expired. Start again from the event page; nothing was charged.", retry: false },
  network: { text: "We lost the connection. Your order is unchanged, and you can try again.", retry: true },
  general: { text: "Checkout did not finish. Nothing was charged, and you can try again.", retry: true },
};

export interface CheckoutFailureStateProps {
  category?: CheckoutFailureCategory;
  /** Short parent context, e.g. the order reference. Never a provider message. */
  context?: string;
  onRetry?: () => void;
  onBack?: () => void;
  contactHref?: string;
  /** Set only from a confirmed success; it is the one case that may say so. */
  confirmedOrderId?: string;
}

export function CheckoutFailureState({
  category = "general",
  context,
  onRetry,
  onBack,
  contactHref,
  confirmedOrderId,
}: CheckoutFailureStateProps) {
  const copy = category in COPY ? COPY[category] : COPY.general;
  return (
    <div role="alert">
      <h2>Checkout did not finish</h2>
      <p>{copy.text}</p>
      {context && <p>{context}</p>}
      {confirmedOrderId && <p>Order {confirmedOrderId} was received.</p>}
      <div>
        {copy.retry && onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
        {onBack && (
          <button type="button" onClick={onBack}>
            Back to the event
          </button>
        )}
        {contactHref && (
          <a href={contactHref}>Contact support</a>
        )}
      </div>
    </div>
  );
}
export default CheckoutFailureState;
