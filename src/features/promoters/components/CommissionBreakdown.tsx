export interface BreakdownLine {
  label: string;
  /** The parent's formatted value. Shown as given. */
  value: string;
  kind?: "gross" | "basis" | "rate" | "adjustment" | "deduction" | "net";
  state?: "estimated" | "finalized";
}

export interface CommissionBreakdownProps {
  lines: BreakdownLine[];
  currency?: string;
  variant?: "compact" | "expanded";
}

export function CommissionBreakdown({ lines, currency, variant = "expanded" }: CommissionBreakdownProps) {
  if (lines.length === 0) return <p>No commission breakdown was supplied.</p>;
  const hasEstimate = lines.some((l) => l.state === "estimated");
  return (
    <section aria-label="Commission breakdown" data-variant={variant}>
      {hasEstimate && <p role="note">Some values here are estimates and can change.</p>}
      <dl>
        {lines.map((line) => (
          <div key={`${line.kind ?? "item"}-${line.label}`} data-kind={line.kind ?? "item"}>
            <dt>
              {line.label}
              {line.state && ` (${line.state === "estimated" ? "estimated" : "finalized"})`}
            </dt>
            <dd>
              {line.value}
              {currency && ` ${currency}`}
            </dd>
            {variant === "expanded" && line.kind && <dd aria-hidden="true">{KIND_TEXT[line.kind]}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

const KIND_TEXT: Record<NonNullable<BreakdownLine["kind"]>, string> = {
  gross: "Starting figure",
  basis: "What commission is based on",
  rate: "How it is applied",
  adjustment: "Added adjustment",
  deduction: "Taken away",
  net: "Final figure as supplied",
};
export default CommissionBreakdown;
