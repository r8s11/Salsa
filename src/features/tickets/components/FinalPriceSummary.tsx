import { formatMoney } from "./OrderLineItem";

export interface FinalPriceSummaryProps {
  /** Authoritative total from the parent, always shown. */
  total: number;
  subtotal?: number;
  fees?: number;
  discount?: number;
  tax?: number;
  currency?: string;
  detailsOpen?: boolean;
}

export function FinalPriceSummary({
  total,
  subtotal,
  fees,
  discount,
  tax,
  currency = "USD",
  detailsOpen = false,
}: FinalPriceSummaryProps) {
  const parts: [string, number | undefined, boolean][] = [
    ["Subtotal", subtotal, false],
    ["Fees", fees, false],
    ["Tax", tax, false],
    ["Discount", discount, true],
  ];
  const shown = parts.filter(([, amount]) => amount !== undefined);
  return (
    <section aria-label="Amount due">
      <p>
        <strong>Total due: {formatMoney(total, currency)}</strong>
      </p>
      {shown.length > 0 && (
        <details open={detailsOpen}>
          <summary>Price details</summary>
          <dl>
            {shown.map(([label, amount, isCredit]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{isCredit ? "−" : ""}{formatMoney(Math.abs(amount as number), currency)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </section>
  );
}
export default FinalPriceSummary;
