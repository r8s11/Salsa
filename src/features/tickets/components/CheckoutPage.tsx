import { OrderSummary } from "./OrderSummary";
import { PaymentMethodPanel } from "./PaymentMethodPanel";
import { CheckoutActionBar } from "./CheckoutActionBar";
import { CheckoutProcessingState } from "./CheckoutProcessingState";
import { CheckoutFailureState, type CheckoutFailureCategory } from "./CheckoutFailureState";
import { RegistrationErrorState } from "./RegistrationErrorState";
import type { ReactNode } from "react";
import type { FeeRow } from "./FeeBreakdown";
import type { DiscountState } from "./DiscountCodeInput";

export interface CheckoutOrder {
  items: { name: string; quantity: number; unitPrice?: number; lineTotal?: number }[];
  fees: FeeRow[];
  total: number;
  currency?: string;
  subtotal?: number;
  feesTotal?: number;
  discount?: number;
  tax?: number;
}

export interface CheckoutPageProps {
  state?: "loading" | "unavailable" | "ready" | "processing" | "failure";
  order?: CheckoutOrder;
  processingMessage?: string;
  elapsedSeconds?: number;
  failure?: { category?: CheckoutFailureCategory; context?: string; confirmedOrderId?: string };
  discount?: { code: string; state: DiscountState; label?: string; onChange: (code: string) => void; onApply: () => void; onRemove?: () => void };
  paymentChildren?: ReactNode;
  supportedMethods?: string[];
  validationSummary?: string[];
  notice?: ReactNode;
  backHref: string;
  onConfirm?: () => void;
  onBack?: () => void;
  onRetryPayment?: () => void;
  onRetryLoad?: () => void;
  contactHref?: string;
}

export function CheckoutPage({
  state = "ready",
  order,
  processingMessage,
  elapsedSeconds,
  failure,
  discount,
  paymentChildren,
  supportedMethods,
  validationSummary,
  notice,
  backHref,
  onConfirm,
  onBack,
  onRetryPayment,
  onRetryLoad,
  contactHref,
}: CheckoutPageProps) {
  return (
    <main aria-busy={state === "processing" || state === "loading"}>
      <h1>Checkout</h1>
      <a href={backHref}>Back to the event</a>
      {state === "loading" && <p role="status">Loading your order…</p>}
      {state === "unavailable" && (
        <RegistrationErrorState category="registration-closed" onRetry={onRetryLoad} focusOnMount={false} />
      )}
      {state === "failure" && (
        <CheckoutFailureState
          category={failure?.category}
          context={failure?.context}
          confirmedOrderId={failure?.confirmedOrderId}
          onRetry={onRetryPayment}
          onBack={onBack}
          contactHref={contactHref}
        />
      )}
      {state === "processing" && (
        <CheckoutProcessingState message={processingMessage} elapsedSeconds={elapsedSeconds} warnAgainstRefresh />
      )}
      {order && state !== "unavailable" && (
        <div className="checkout-page__columns">
          <section aria-label="Your order">
            <OrderSummary
              items={order.items}
              fees={order.fees}
              total={order.total}
              currency={order.currency}
              subtotal={order.subtotal}
              feesTotal={order.feesTotal}
              discount={order.discount}
              tax={order.tax}
              discountCode={discount?.code}
              discountState={discount?.state}
              discountLabel={discount?.label}
              onDiscountChange={discount?.onChange}
              onDiscountApply={discount?.onApply}
              onDiscountRemove={discount?.onRemove}
              variant="expanded"
            />
          </section>
          <section aria-label="Payment">
            <PaymentMethodPanel
              supportedMethods={supportedMethods}
              state={
                state === "processing"
                  ? "loading"
                  : failure?.category === "declined" || failure?.category === "method-unavailable"
                    ? "provider-error"
                    : "ready"
              }
              onRetry={onRetryPayment}
            >
              {paymentChildren}
            </PaymentMethodPanel>
          </section>
        </div>
      )}
      {state === "ready" && (
        <CheckoutActionBar
          amountDue={order?.total}
          currency={order?.currency}
          onConfirm={onConfirm}
          onBack={onBack}
          validationSummary={validationSummary}
          notice={notice}
          layout="sticky"
        />
      )}
    </main>
  );
}
export default CheckoutPage;
