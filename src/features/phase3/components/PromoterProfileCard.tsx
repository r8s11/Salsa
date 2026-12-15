export interface PromoterProfileCardProps { name: string; email?: string; stats?: { label: string; value: number | null }[]; onEdit?: () => void; }
export function PromoterProfileCard({ name = "", email, stats = [], onEdit }: Partial<PromoterProfileCardProps> = {}) {
  return <article><h3>{name}</h3>{email && <p>{email}</p>}{stats.map((s,i)=><div key={i}>{s.label}: {s.value ?? "—"}</div>)}{onEdit && <button onClick={onEdit}>Edit</button>}</article>;
}
export default PromoterProfileCard;
