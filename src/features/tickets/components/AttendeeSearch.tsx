export interface AttendeeSearchProps { value: string; onChange: (v: string) => void; }
export function AttendeeSearch({ value, onChange }: AttendeeSearchProps) { return <input aria-label="Search attendees" value={value} onChange={(e) => onChange(e.target.value)} />; }
export default AttendeeSearch;
