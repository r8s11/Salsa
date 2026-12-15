import { OrderLineItem, type OrderLineItemProps } from "./OrderLineItem";
import { FeeBreakdown, type FeeRow } from "./FeeBreakdown";
import { DiscountCodeInput, type DiscountState } from "./DiscountCodeInput";
import { FinalPriceSummary } from "./FinalPriceSummary";

export interface OrderSummaryProps {
  items: Pick<OrderLineItemProps, "name" | "quantity" | "unitPrice" | "lineTotal">[];
  fees: FeeRow[];
  total: number;
  currency?: string;
  subtotal?: number;
  feesTotal?: number;
  discount?: number;
  tax?: number;
  discountCode?: string;
  discountState?: DiscountState;
  discountLabel?: string;
  onDiscountChange?: (code: string) => void;
  onDiscountApply?: () => void;
  onDiscountRemove?: () => void;
  variant?: "compact" | "expanded";
}

export function OrderSummary({
  items,
  fees,
  total,
  currency = "USD",
  subtotal,
  feesTotal,
  discount,
  tax,
  discountCode,
  discountState,
  discountLabel,
  onDiscountChange,
  onDiscountApply,
  onDiscountRemove,
  variant = "expanded",
}: OrderSummaryProps) {
  if (items.length === 0) {
    return <p>Your order is empty.</p>;
  }
  const incomplete = items.some((item) => item.unitPrice === undefined || item.lineTotal === undefined);
  return (
    <section aria-label="Order summary" data-variant={variant}>
      <ul>
        {items.map((item, index) => (
          <OrderLineItem key={`${item.name}-${index}`} {...item} currency={currency} variant={variant === "compact" ? "compact" : "regular"} />
        ))}
      </ul>
      {discountCode !== undefined && onDiscountChange && onDiscountApply && (
        <DiscountCodeInput
          value={discountCode}
          state={discountState}
          appliedLabel={discountLabel}
          onChange={onDiscountChange}
          onApply={onDiscountApply}
          onRemove={onDiscountRemove}
        />
      )}
      <FeeBreakdown rows={fees} currency={currency} />
      <FinalPriceSummary
        total={total}
        subtotal={subtotal}
        fees={feesTotal}
        discount={discount}
        tax={tax}
        currency={currency}
        detailsOpen={variant === "expanded"}
      />
      {incomplete && <p>Some prices are still being confirmed.</p>}
    </section>
  );
}
export default OrderSummary;
