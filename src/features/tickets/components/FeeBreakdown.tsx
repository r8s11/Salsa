import { formatMoney } from "./OrderLineItem";

export interface FeeRow {
  label: string;
  amount: number;
  /** Explanation shown under the label; required before a fee is called mandatory. */
  description?: string;
  kind?: "fee" | "discount" | "tax";
  mandatory?: boolean;
}

export interface FeeBreakdownProps {
  rows: FeeRow[];
  currency?: string;
  total?: number;
  totalLabel?: string;
  collapsed?: boolean;
}

export function FeeBreakdown({ rows, currency = "USD", total, totalLabel = "Total", collapsed = false }: FeeBreakdownProps) {
  const shown = collapsed ? rows.filter((row) => row.mandatory) : rows;
  return (
    <section aria-label="Charges">
      <ul>
        {shown.map((row, index) => {
          const isCredit = row.kind === "discount" || row.amount < 0;
          return (
            <li key={`${row.label}-${index}`} data-kind={isCredit ? "discount" : row.kind ?? "fee"}>
              <span>{row.label}</span>
              {row.mandatory && <span> Required</span>}
              {!isCredit && <span> {row.description ?? ""}</span>}
              <span>
                {" "}
                {isCredit ? "−" : ""}
                {formatMoney(Math.abs(row.amount), currency)}
              </span>
            </li>
          );
        })}
      </ul>
      {total !== undefined && (
        <p>
          {totalLabel}: {formatMoney(total, currency)}
        </p>
      )}
    </section>
  );
}
export default FeeBreakdown;
