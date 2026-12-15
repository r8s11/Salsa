export interface TicketSalesWindowProps { startsAt: string | null; endsAt: string | null; onChange: (s: string | null, e: string | null) => void; disabled?: boolean; }
export function TicketSalesWindow({ startsAt, endsAt, onChange, disabled = false }: TicketSalesWindowProps) {
  return (
    <div>
      <label>On sale from <input type="datetime-local" value={startsAt ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null, endsAt)} /></label>
      <label>Until <input type="datetime-local" value={endsAt ?? ""} disabled={disabled} onChange={(e) => onChange(startsAt, e.target.value || null)} /></label>
    </div>
  );
}
export default TicketSalesWindow;
