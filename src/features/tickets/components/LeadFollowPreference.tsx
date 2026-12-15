export interface LeadFollowPreferenceProps { value: boolean; onChange: (v: boolean) => void; disabled?: boolean; }
export function LeadFollowPreference({ value, onChange, disabled = false }: LeadFollowPreferenceProps) {
  return (
    <label>
      <input type="checkbox" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      Follow for updates
    </label>
  );
}
export default LeadFollowPreference;
