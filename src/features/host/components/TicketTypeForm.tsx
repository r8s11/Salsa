import { type TicketTypeVisibility } from "../../tickets/model/ticketTypes";
import type { Dispatch, FormEvent, SetStateAction } from "react";

export interface TicketTypeFormState {
  name: string;
  description: string;
  price: string;
  currency: string;
  quantityLimit: string;
  minPerOrder: string;
  maxPerOrder: string;
  salesStartAt: string;
  salesEndAt: string;
  visibility: TicketTypeVisibility;
  isActive: boolean;
}

export interface TicketTypeFormProps {
  handleSubmit: (e: FormEvent<Element>) => Promise<void>;
  form: TicketTypeFormState;
  setForm: Dispatch<SetStateAction<TicketTypeFormState>>;
  formError: string | null;
  isSaving: boolean;
  closeForm: () => void;
}

export function TicketTypeForm({
  handleSubmit,
  form,
  setForm,
  formError,
  isSaving,
  closeForm,
}: TicketTypeFormProps) {
  return (
    <form className="host-ticket-type-form" onSubmit={handleSubmit}>
      <label className="host-ticket-type-form__field" htmlFor="ticket-type-name">
        Name
        <input
          id="ticket-type-name"
          value={form.name}
          required
          maxLength={120}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </label>

      <label className="host-ticket-type-form__field" htmlFor="ticket-type-description">
        Description
        <textarea
          id="ticket-type-description"
          value={form.description}
          maxLength={2000}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>

      <div className="host-ticket-type-form__row">
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-price">
          Price
          <input
            id="ticket-type-price"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />
        </label>
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-currency">
          Currency
          <input
            id="ticket-type-currency"
            value={form.currency}
            maxLength={3}
            onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
          />
        </label>
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-quantity">
          Quantity limit
          <input
            id="ticket-type-quantity"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={form.quantityLimit}
            placeholder="Unlimited"
            onChange={(e) => setForm({ ...form, quantityLimit: e.target.value })}
          />
        </label>
      </div>

      <div className="host-ticket-type-form__row">
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-min">
          Minimum per order
          <input
            id="ticket-type-min"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={form.minPerOrder}
            onChange={(e) => setForm({ ...form, minPerOrder: e.target.value })}
          />
        </label>
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-max">
          Maximum per order
          <input
            id="ticket-type-max"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={form.maxPerOrder}
            onChange={(e) => setForm({ ...form, maxPerOrder: e.target.value })}
          />
        </label>
      </div>

      <div className="host-ticket-type-form__row">
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-start">
          Sales start
          <input
            id="ticket-type-start"
            type="datetime-local"
            value={form.salesStartAt}
            onChange={(e) => setForm({ ...form, salesStartAt: e.target.value })}
          />
        </label>
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-end">
          Sales end
          <input
            id="ticket-type-end"
            type="datetime-local"
            value={form.salesEndAt}
            onChange={(e) => setForm({ ...form, salesEndAt: e.target.value })}
          />
        </label>
      </div>

      <div className="host-ticket-type-form__row">
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-visibility">
          Visibility
          <select
            id="ticket-type-visibility"
            value={form.visibility}
            onChange={(e) =>
              setForm({
                ...form,
                visibility: e.target.value as TicketTypeVisibility,
              })
            }
          >
            <option value="public">Public</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <label className="host-ticket-type-form__field" htmlFor="ticket-type-active">
          Status
          <select
            id="ticket-type-active"
            value={form.isActive ? "active" : "inactive"}
            onChange={(e) => setForm({ ...form, isActive: e.target.value === "active" })}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>

      {formError && (
        <p className="host-ticket-type-form__error" role="alert">
          {formError}
        </p>
      )}

      <div className="host-ticket-type-form__actions">
        <button type="submit" className="admin-btn admin-btn--primary" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save ticket type"}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={closeForm}
          disabled={isSaving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
