import { useId } from "react";
import type { TicketTypeVisibility } from "../model/ticketTypes";
import { TicketPriceInput } from "./TicketPriceInput";
import { TicketQuantityInput } from "./TicketQuantityInput";
import { TicketSalesWindow } from "./TicketSalesWindow";
import { TicketVisibilityControl } from "./TicketVisibilityControl";

export interface TicketTypeFormValue {
  name: string;
  description?: string;
  price: number | null;
  quantity: number | null;
  visibility: TicketTypeVisibility;
  startsAt: string | null;
  endsAt: string | null;
}

export type TicketTypeFormErrors = Partial<Record<keyof TicketTypeFormValue, string>>;

export interface TicketTypeFormProps {
  mode?: "create" | "edit";
  value: TicketTypeFormValue;
  initialValue?: TicketTypeFormValue;
  errors?: TicketTypeFormErrors;
  onChange: (value: TicketTypeFormValue) => void;
  onSubmit: (value: TicketTypeFormValue) => void;
  onCancel?: () => void;
  disabled?: boolean;
}

function isDirty(value: TicketTypeFormValue, initial?: TicketTypeFormValue) {
  if (!initial) return false;
  return (Object.keys(value) as (keyof TicketTypeFormValue)[]).some((key) => value[key] !== initial[key]);
}

export function TicketTypeForm({
  mode = "create",
  value,
  initialValue,
  errors = {},
  onChange,
  onSubmit,
  onCancel,
  disabled = false,
}: TicketTypeFormProps) {
  const id = useId();
  const nameId = `${id}-name`;
  const descriptionId = `${id}-description`;
  const dirty = isDirty(value, initialValue);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(value);
      }}
      aria-label={mode === "edit" ? "Edit ticket type" : "New ticket type"}
      data-dirty={dirty || undefined}
    >
      {dirty && <p role="status">Unsaved changes</p>}
      <label htmlFor={nameId}>Name</label>
      <input
        id={nameId}
        value={value.name}
        disabled={disabled}
        aria-invalid={!!errors.name}
        aria-describedby={errors.name ? `${nameId}-error` : undefined}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      {errors.name && (
        <p id={`${nameId}-error`} role="alert">
          {errors.name}
        </p>
      )}
      <label htmlFor={descriptionId}>Description</label>
      <textarea
        id={descriptionId}
        value={value.description ?? ""}
        disabled={disabled}
        onChange={(e) => onChange({ ...value, description: e.target.value })}
      />
      <TicketPriceInput
        value={value.price}
        disabled={disabled}
        error={errors.price}
        onChange={(price) => onChange({ ...value, price })}
      />
      <TicketQuantityInput
        value={value.quantity}
        disabled={disabled}
        error={errors.quantity}
        onChange={(quantity) => onChange({ ...value, quantity })}
      />
      <TicketVisibilityControl
        value={value.visibility}
        disabled={disabled}
        onChange={(visibility) => onChange({ ...value, visibility })}
      />
      <TicketSalesWindow
        startsAt={value.startsAt}
        endsAt={value.endsAt}
        disabled={disabled}
        startError={errors.startsAt}
        endError={errors.endsAt}
        onChange={(startsAt, endsAt) => onChange({ ...value, startsAt, endsAt })}
      />
      <div>
        <button type="submit" disabled={disabled}>
          {mode === "edit" ? "Save changes" : "Create ticket type"}
        </button>
        {onCancel && (
          <button type="button" disabled={disabled} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
export default TicketTypeForm;
