import type { ReactNode } from "react";

export interface ContactRow {
  id: string;
  displayName?: string;
  email?: string;
  phone?: string;
  tags?: string[];
  source?: string;
  lastInteraction?: string;
  consent?: string;
}

export interface ContactTableProps {
  rows: ContactRow[];
  /** Only these fields are ever rendered. */
  fields?: (keyof ContactRow)[];
  selected?: string[];
  onSelectionChange?: (ids: string[]) => void;
  sort?: { key: keyof ContactRow; direction: "asc" | "desc" };
  onSortChange?: (sort: { key: keyof ContactRow; direction: "asc" | "desc" }) => void;
  page?: { index: number; hasMore: boolean };
  onPageChange?: (index: number) => void;
  rowActions?: (row: ContactRow) => ReactNode;
  loading?: boolean;
  error?: string | null;
  restricted?: boolean;
  restrictedMessage?: string;
}

const COLUMNS: { key: keyof ContactRow; label: string }[] = [
  { key: "displayName", label: "Name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "tags", label: "Tags" },
  { key: "source", label: "Source" },
  { key: "lastInteraction", label: "Last interaction" },
  { key: "consent", label: "Consent" },
];

export function ContactTable({
  rows,
  fields,
  selected = [],
  onSelectionChange,
  sort,
  onSortChange,
  page,
  onPageChange,
  rowActions,
  loading = false,
  error = null,
  restricted = false,
  restrictedMessage,
}: ContactTableProps) {
  if (restricted) return <p role="status">{restrictedMessage ?? "You do not have access to contacts."}</p>;
  if (loading) return <p role="status">Loading contacts…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (rows.length === 0) return <p>No contacts yet.</p>;
  const columns = COLUMNS.filter((c) => !fields || fields.includes(c.key));
  const value = (row: ContactRow, key: keyof ContactRow) => {
    const v = row[key];
    if (v == null || v === "") return "Not shared";
    return Array.isArray(v) ? v.join(", ") : String(v);
  };
  const selectAll = selected.length === rows.length;
  return (
    <section aria-label="Contacts">
      <table>
        <caption>Contacts you can manage</caption>
        <thead>
          <tr>
            {onSelectionChange && (
              <th scope="col">
                <span aria-hidden="true">Select</span>
                <input
                  type="checkbox"
                  aria-label="Select all contacts on this page"
                  checked={selectAll}
                  onChange={() => onSelectionChange(selectAll ? [] : rows.map((r) => r.id))}
                />
              </th>
            )}
            {columns.map((c) => (
              <th key={c.key} scope="col">
                {onSortChange ? (
                  <button type="button" aria-sort={sort?.key === c.key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"} onClick={() => onSortChange({ key: c.key, direction: sort?.key === c.key && sort.direction === "asc" ? "desc" : "asc" })}>
                    {c.label}
                  </button>
                ) : (
                  c.label
                )}
              </th>
            ))}
            {rowActions && <th scope="col">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-contact-id={row.id}>
              {onSelectionChange && (
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${row.displayName ?? row.id}`}
                    checked={selected.includes(row.id)}
                    onChange={() => onSelectionChange(selected.includes(row.id) ? selected.filter((id) => id !== row.id) : [...selected, row.id])}
                  />
                </td>
              )}
              {columns.map((c) => (
                <td key={c.key} data-label={c.label}>
                  {value(row, c.key)}
                </td>
              ))}
              {rowActions && <td data-label="Actions">{rowActions(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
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
export default ContactTable;
