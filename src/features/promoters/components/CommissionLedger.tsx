import { useMemo, useState, type ReactNode } from "react";

export interface LedgerEntry {
  id: string;
  eventName?: string;
  promoterName?: string;
  date?: string;
  reference?: string;
  /** The parent's formatted amount, already including its currency. */
  amount?: string;
  currency?: string;
  status?: string;
}

export interface CommissionLedgerProps {
  entries: LedgerEntry[];
  /** Records the viewer may not see are never shown; this states why. */
  restricted?: boolean;
  restrictedMessage?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  searchable?: boolean;
  filters?: ReactNode;
  page?: { index: number; hasMore: boolean };
  onPageChange?: (index: number) => void;
  onSelect?: (id: string) => void;
}

export function CommissionLedger({
  entries,
  restricted = false,
  restrictedMessage,
  loading = false,
  error = null,
  onRetry,
  searchable = false,
  filters,
  page,
  onPageChange,
  onSelect,
}: CommissionLedgerProps) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => [e.eventName, e.promoterName, e.reference, e.status].some((v) => v?.toLowerCase().includes(q)));
  }, [entries, query]);
  if (restricted) return <p role="status">{restrictedMessage ?? "You do not have access to commission records."}</p>;
  if (loading) return <p role="status">Loading commission records…</p>;
  if (error) {
    return (
      <div role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return (
    <section aria-label="Commission ledger">
      {searchable && (
        <div>
          <label htmlFor="commission-search">Search records</label>
          <input id="commission-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
      {filters}
      {entries.length === 0 ? (
        <p>No commission records yet.</p>
      ) : shown.length === 0 ? (
        <p>No records match your search.</p>
      ) : (
        <table>
          <caption>Commission records</caption>
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Promoter</th>
              <th scope="col">Date</th>
              <th scope="col">Reference</th>
              <th scope="col">Amount</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((entry) => (
              <tr key={entry.id} onClick={onSelect ? () => onSelect(entry.id) : undefined} tabIndex={onSelect ? 0 : undefined} onKeyDown={onSelect ? (e) => { if (e.key === "Enter") onSelect(entry.id); } : undefined}>
                <td data-label="Event">{entry.eventName ?? "—"}</td>
                <td data-label="Promoter">{entry.promoterName ?? "—"}</td>
                <td data-label="Date">{entry.date ?? "—"}</td>
                <td data-label="Reference">{entry.reference ?? "—"}</td>
                <td data-label="Amount">
                  {entry.amount ?? "Not reported"}
                  {entry.currency && !entry.amount ? ` ${entry.currency}` : ""}
                </td>
                <td data-label="Status">{entry.status ?? "Status not reported"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {page && onPageChange && (
        <div>
          <button type="button" disabled={page.index === 0} onClick={() => onPageChange(page.index - 1)}>
            Previous
          </button>
          <span>Page {page.index + 1}</span>
          <button type="button" disabled={!page.hasMore} onClick={() => onPageChange(page.index + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export default CommissionLedger;
