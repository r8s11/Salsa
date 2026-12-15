export interface TicketVisibilityControlProps { value: "public" | "hidden"; onChange: (v: "public" | "hidden") => void; disabled?: boolean; }
export function TicketVisibilityControl({ value, onChange, disabled = false }: TicketVisibilityControlProps) {
  return (
    <fieldset disabled={disabled}>
      <legend>Visibility</legend>
      <label><input type="radio" checked={value === "public"} onChange={() => onChange("public")} /> Public</label>
      <label><input type="radio" checked={value === "hidden"} onChange={() => onChange("hidden")} /> Hidden</label>
    </fieldset>
  );
}
export default TicketVisibilityControl;
