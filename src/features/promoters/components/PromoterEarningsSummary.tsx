export interface EarningsFigures {
  earned?: string;
  pending?: string;
  approved?: string;
  paid?: string;
  disputed?: string;
  /** Only shown when the parent supplies it; never inferred from the others. */
  availableBalance?: string;
  lifetimeEarnings?: string;
}

export interface PromoterEarningsSummaryProps {
  figures: EarningsFigures;
  period?: string;
  currency?: string;
  /** The parent confirms funds may be withdrawn; nothing here implies it.
   * Until then the summary says the balance is not withdrawable yet. */
  payoutAvailable?: boolean;
  payoutNote?: string;
}

const LABELS: { key: keyof EarningsFigures; label: string }[] = [
  { key: "earned", label: "Earned" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "paid", label: "Paid" },
  { key: "disputed", label: "In dispute" },
];

export function PromoterEarningsSummary({ figures, period, currency, payoutAvailable = false, payoutNote }: PromoterEarningsSummaryProps) {
  const hasBalance = figures.availableBalance != null;
  const hasLifetime = figures.lifetimeEarnings != null;
  return (
    <section aria-label="Earnings summary">
      <h2>Earnings</h2>
      {period && <p>Period: {period}</p>}
      <dl>
        {LABELS.map(({ key, label }) =>
          figures[key] != null ? (
            <div key={key}>
              <dt>{label}</dt>
              <dd>
                {figures[key]}
                {currency && ` ${currency}`}
              </dd>
            </div>
          ) : null,
        )}
        {hasBalance && (
          <div>
            <dt>Available balance</dt>
            <dd>
              {figures.availableBalance}
              {currency && ` ${currency}`}
            </dd>
          </div>
        )}
        {hasLifetime && (
          <div>
            <dt>Lifetime earnings</dt>
            <dd>
              {figures.lifetimeEarnings}
              {currency && ` ${currency}`}
            </dd>
          </div>
        )}
      </dl>
      {hasBalance && hasLifetime && <p>Available balance is part of lifetime earnings, not a second figure on top of it.</p>}
      <p role="note">{payoutAvailable ? (payoutNote ?? "Your available balance can be paid out.") : (payoutNote ?? "Nothing here can be withdrawn yet; payouts are confirmed separately.")}</p>
    </section>
  );
}
export default PromoterEarningsSummary;
