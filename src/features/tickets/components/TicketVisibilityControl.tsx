import type { TicketTypeVisibility } from "../model/ticketTypes";

const EXPLANATIONS: Record<TicketTypeVisibility, string> = {
  public: "Shown on the event page and available for registration.",
  hidden: "Not shown to attendees. It is kept, not deleted, and can be made public again.",
};

export interface TicketVisibilityControlProps {
  value: TicketTypeVisibility;
  onChange: (value: TicketTypeVisibility) => void;
  options?: TicketTypeVisibility[];
  disabled?: boolean;
  readOnly?: boolean;
  legend?: string;
}

export function TicketVisibilityControl({
  value,
  onChange,
  options = ["public", "hidden"],
  disabled = false,
  readOnly = false,
  legend = "Visibility",
}: TicketVisibilityControlProps) {
  return (
    <fieldset disabled={disabled || readOnly}>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name="ticket-visibility"
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {option === "public" ? "Public" : "Hidden"}
          <span> {EXPLANATIONS[option]}</span>
        </label>
      ))}
    </fieldset>
  );
}
export default TicketVisibilityControl;
