export interface AttendeeFiltersProps { status: string; onChange: (v: string) => void; options: string[]; }
export function AttendeeFilters({ status, onChange, options }: AttendeeFiltersProps) { return <select aria-label="Filter" value={status} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>; }
export default AttendeeFilters;
