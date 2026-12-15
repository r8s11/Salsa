export interface PromoterAssignmentPanelProps { promoters: { id: string; name: string }[]; assignedIds: string[]; onToggle?: (id: string) => void; }
export function PromoterAssignmentPanel({ promoters = [], assignedIds = [], onToggle }: Partial<PromoterAssignmentPanelProps> = {}) {
  return <div>{promoters.map((p)=> <label key={p.id}><input type="checkbox" checked={assignedIds.includes(p.id)} onChange={()=>onToggle?.(p.id)} />{p.name}</label>)}</div>;
}
export default PromoterAssignmentPanel;
