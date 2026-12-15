export interface ManualGuestEntryProps { name: string; onChange: (v: string) => void; onAdd: () => void; }
export function ManualGuestEntry({ name, onChange, onAdd }: ManualGuestEntryProps) { return <div><input aria-label="Guest name" value={name} onChange={(e) => onChange(e.target.value)} /><button type="button" onClick={onAdd}>Add</button></div>; }
export default ManualGuestEntry;
