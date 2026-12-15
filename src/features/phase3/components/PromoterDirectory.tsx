export interface PromoterDirectoryItem { id: string; name: string; status?: string; }
export interface PromoterDirectoryProps { items: PromoterDirectoryItem[]; loading?: boolean; emptyMessage?: string; onSelect?: (id: string) => void; }
export function PromoterDirectory({ items = [], loading = false, emptyMessage = "No promoters", onSelect }: Partial<PromoterDirectoryProps> = {}) {
  if (loading) return <div role="status">Loading…</div>;
  if (items.length === 0) return <div>{emptyMessage}</div>;
  return <ul>{items.map((i) => <li key={i.id}><button type="button" onClick={() => onSelect?.(i.id)}>{i.name} {i.status && `(${i.status})`}</button></li>)}</ul>;
}
export default PromoterDirectory;
