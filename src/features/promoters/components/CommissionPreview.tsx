export interface PreviewInput {
  label: string;
  value: string;
}

export interface CommissionPreviewProps {
  /** The parent's formatted example amount, e.g. "$84.00 USD". */
  amount?: string;
  currency?: string;
  inputs?: PreviewInput[];
  assumptions?: string[];
  /** "estimate" until the parent says the figure is settled. */
  kind?: "estimate" | "finalized";
  incompleteReason?: string;
}

export function CommissionPreview({ amount, currency, inputs = [], assumptions = [], kind = "estimate", incompleteReason }: CommissionPreviewProps) {
  const hasAmount = amount != null && amount !== "";
  return (
    <section aria-label="Commission preview">
      <h2>Commission preview</h2>
      <p role="note">{kind === "estimate" ? "This is an estimate, not a final amount. It can change." : "This amount is finalized."}</p>
      {hasAmount ? (
        <p>
          <strong>{amount}</strong>
          {currency && ` ${currency}`}
        </p>
      ) : (
        <p>{incompleteReason ?? "There is not enough information for an estimate yet."}</p>
      )}
      {inputs.length > 0 && (
        <section aria-label="What this estimate uses">
          <h3>What this estimate uses</h3>
          <dl>
            {inputs.map((input) => (
              <div key={input.label}>
                <dt>{input.label}</dt>
                <dd>{input.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {assumptions.length > 0 && (
        <section aria-label="Assumptions">
          <h3>Assumptions</h3>
          <ul>
            {assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
export default CommissionPreview;
