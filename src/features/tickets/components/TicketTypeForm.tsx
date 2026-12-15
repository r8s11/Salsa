import { TicketPriceInput } from "./TicketPriceInput";
import { TicketQuantityInput } from "./TicketQuantityInput";
import { TicketSalesWindow } from "./TicketSalesWindow";
import { TicketVisibilityControl } from "./TicketVisibilityControl";
export interface TicketTypeFormValue { name: string; price: number | null; quantity: number | null; visibility: "public" | "hidden"; startsAt: string | null; endsAt: string | null; }
export interface TicketTypeFormProps { value: TicketTypeFormValue; onChange: (v: TicketTypeFormValue) => void; onSubmit: () => void; disabled?: boolean; }
export function TicketTypeForm({ value, onChange, onSubmit, disabled = false }: TicketTypeFormProps) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <label>Name <input value={value.name} disabled={disabled} onChange={(e) => onChange({ ...value, name: e.target.value })} /></label>
      <TicketPriceInput value={value.price} disabled={disabled} onChange={(p) => onChange({ ...value, price: p })} />
      <TicketQuantityInput value={value.quantity} disabled={disabled} onChange={(q) => onChange({ ...value, quantity: q })} />
      <TicketVisibilityControl value={value.visibility} disabled={disabled} onChange={(v) => onChange({ ...value, visibility: v })} />
      <TicketSalesWindow startsAt={value.startsAt} endsAt={value.endsAt} disabled={disabled} onChange={(s, e) => onChange({ ...value, startsAt: s, endsAt: e })} />
      <button type="submit" disabled={disabled}>Save</button>
    </form>
  );
}
export default TicketTypeForm;
