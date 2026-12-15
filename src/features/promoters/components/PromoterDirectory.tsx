import { useState } from "react";

export interface PromoterRecord {
  id: string;
  name: string;
  avatarUrl?: string;
  relationshipStatus?: string;
  eventCount?: number;
  eventNames?: string[];
}

export interface PromoterDirectoryProps {
  promoters: PromoterRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  searchable?: boolean;
  relationships?: string[];
  onRowAction?: (promoter: PromoterRecord) => { label: string; onAction: () => void }[];
  page?: { page: number; pageCount: number; onPageChange: (page: number) => void };
}

export function PromoterDirectory({
  promoters,
  loading = false,
  error = null,
  onRetry,
  searchable = false,
  relationships,
  onRowAction,
  page,
}: PromoterDirectoryProps) {
  const [query, setQuery] = useState("");
  const [relationship, setRelationship] = useState("");
  const [sortAscending, setSortAscending] = useState(true);

  const visible = promoters
    .filter((p) => (query ? p.name.toLowerCase().includes(query.toLowerCase()) : true))
    .filter((p) => (relationship ? p.relationshipStatus === relationship : true))
    .sort((a, b) => (sortAscending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));

  return (
    <section aria-label="Promoters">
      {searchable && (
        <div>
          <label htmlFor="promoter-search">Search promoters</label>
          <input id="promoter-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          {relationships && relationships.length > 0 && (
            <>
              <label htmlFor="promoter-relationship">Relationship</label>
              <select id="promoter-relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)}>
                <option value="">All</option>
                {relationships.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </>
          )}
          <button type="button" onClick={() => setSortAscending((v) => !v)}>
            Sort by name {sortAscending ? "A–Z" : "Z–A"}
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">Loading promoters…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      ) : visible.length === 0 ? (
        <p>{promoters.length === 0 ? "No promoters yet." : "No promoters match your search."}</p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th scope="col">Promoter</th>
                <th scope="col">Relationship</th>
                <th scope="col">Events</th>
                {onRowAction && <th scope="col">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const actions = onRowAction?.(p) ?? [];
                return (
                  <tr key={p.id}>
                    <td>
                      {p.avatarUrl && <img src={p.avatarUrl} alt="" width={24} height={24} />} {p.name}
                    </td>
                    <td>{p.relationshipStatus ?? ""}</td>
                    <td title={p.eventNames?.join(", ")}>{p.eventCount ?? ""}</td>
                    {onRowAction && (
                      <td>
                        {actions.map((action) => (
                          <button key={action.label} type="button" onClick={action.onAction}>
                            {action.label}
                          </button>
                        ))}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul aria-label="Promoter cards">
            {visible.map((p) => (
              <li key={p.id}>
                {p.avatarUrl && <img src={p.avatarUrl} alt="" width={32} height={32} />}
                <p>{p.name}</p>
                {p.relationshipStatus && <p>{p.relationshipStatus}</p>}
                {p.eventCount !== undefined && <p>{p.eventCount} events</p>}
              </li>
            ))}
          </ul>
        </>
      )}
      {page && page.pageCount > 1 && (
        <div>
          <button type="button" disabled={page.page <= 1} onClick={() => page.onPageChange(page.page - 1)}>
            Previous
          </button>
          <span>
            Page {page.page} of {page.pageCount}
          </span>
          <button type="button" disabled={page.page >= page.pageCount} onClick={() => page.onPageChange(page.page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export default PromoterDirectory;
