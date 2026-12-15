export interface AttributionRecord {
  id: string;
  eventName?: string;
  sourceIdentity?: string;
  promoterName?: string;
  campaignName?: string;
  reference?: string;
  date?: string;
  /** The parent's formatted amount, e.g. "$1,120.00 USD". */
  amount?: string;
}

export interface SortState {
  key: keyof AttributionRecord;
  direction: "asc" | "desc";
}

export interface SalesAttributionTableProps {
  records: AttributionRecord[];
  /** Fields the viewer may see; anything else is shown as restricted. */
  visibleFields?: (keyof AttributionRecord)[];
  sort?: SortState;
  onSortChange?: (sort: SortState) => void;
  page?: { index: number; hasMore: boolean; total?: number };
  onPageChange?: (index: number) => void;
  onRowSelect?: (id: string) => void;
  loading?: boolean;
  error?: string | null;
  restricted?: boolean;
  restrictedMessage?: string;
}

const COLUMNS: { key: keyof AttributionRecord; label: string }[] = [
  { key: "eventName", label: "Event" },
  { key: "sourceIdentity", label: "Source" },
  { key: "promoterName", label: "Promoter" },
  { key: "campaignName", label: "Campaign" },
  { key: "reference", label: "Reference" },
  { key: "date", label: "Date" },
  { key: "amount", label: "Attributed amount" },
];

export function SalesAttributionTable({
  records,
  visibleFields,
  sort,
  onSortChange,
  page,
  onPageChange,
  onRowSelect,
  loading = false,
  error = null,
  restricted = false,
  restrictedMessage,
}: SalesAttributionTableProps) {
  if (restricted) return <p role="status">{restrictedMessage ?? "You do not have access to attribution records."}</p>;
  if (loading) return <p role="status">Loading attribution records…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (records.length === 0) return <p>No attribution records yet.</p>;
  const columns = COLUMNS.filter((c) => !visibleFields || visibleFields.includes(c.key));
  const hidden = COLUMNS.length - columns.length;
  const cell = (record: AttributionRecord, key: keyof AttributionRecord) => {
    if (visibleFields && !visibleFields.includes(key)) return "Restricted";
    const value = record[key];
    return value == null || value === "" ? "—" : String(value);
  };
  const sortButton = (key: keyof AttributionRecord, label: string) => {
    if (!onSortChange) return label;
    const active = sort?.key === key;
    const next = active && sort?.direction === "asc" ? "desc" : "asc";
    return (
      <button type="button" onClick={() => onSortChange({ key, direction: next })} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
        {label}
        {active ? (sort.direction === "asc" ? " ▲" : " ▼") : ""}
      </button>
    );
  };
  return (
    <section aria-label="Sales attribution">
      <table>
        <caption>Attribution records{page?.total != null ? ` (${page.total} total)` : ""}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col">
                {sortButton(c.key, c.label)}
              </th>
            ))}
            {onRowSelect && <th scope="col">Details</th>}
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              {columns.map((c) => (
                <td key={c.key} data-label={c.label}>
                  {cell(record, c.key)}
                </td>
              ))}
              {onRowSelect && (
                <td>
                  <button type="button" onClick={() => onRowSelect(record.id)} aria-label={`Details for ${record.reference ?? record.id}`}>
                    Details
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {hidden > 0 && <p>{hidden} field{hidden === 1 ? " is" : "s are"} restricted for you.</p>}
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
export default SalesAttributionTable;
