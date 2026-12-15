import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { Plus, Pencil, Power } from "lucide-react";
import HostBackLink from "../../features/host/components/HostBackLink";
import HostEmptyState from "../../features/host/components/HostEmptyState";
import AdminErrorBanner from "../../features/admin/components/common/AdminErrorBanner";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import { useEventTicketTypes } from "../../features/tickets/hooks/useEventTicketTypes";
import {
  EMPTY_EVENT_TICKET_TYPE,
  formatTicketPrice,
  type EventTicketType,
  type EventTicketTypeInput,
  type TicketTypeVisibility,
} from "../../features/tickets/model/ticketTypes";
import "../../styles/admin.css";
import "./HostTicketTypesPage.css";

interface TicketTypeFormState {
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

const EMPTY_FORM: TicketTypeFormState = {
  name: "",
  description: "",
  price: "0",
  currency: "USD",
  quantityLimit: "",
  minPerOrder: "1",
  maxPerOrder: "10",
  salesStartAt: "",
  salesEndAt: "",
  visibility: "public",
  isActive: true,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formFromTicketType(ticketType: EventTicketType): TicketTypeFormState {
  return {
    name: ticketType.name,
    description: ticketType.description ?? "",
    price: (ticketType.priceCents / 100).toFixed(2),
    currency: ticketType.currency,
    quantityLimit: ticketType.quantityLimit === null ? "" : String(ticketType.quantityLimit),
    minPerOrder: String(ticketType.minPerOrder),
    maxPerOrder: String(ticketType.maxPerOrder),
    salesStartAt: isoToLocalInput(ticketType.salesStartAt),
    salesEndAt: isoToLocalInput(ticketType.salesEndAt),
    visibility: ticketType.visibility,
    isActive: ticketType.isActive,
  };
}

function parsePositiveInteger(value: string, label: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${label} must be a positive whole number.`);
  }
  return parsed;
}

function formToInput(form: TicketTypeFormState): EventTicketTypeInput {
  const name = form.name.trim();
  if (!name) throw new Error("Ticket type name is required.");
  if (name.length > 120) throw new Error("Ticket type name must be 120 characters or fewer.");

  const priceDollars = Number(form.price);
  if (form.price.trim() === "" || !Number.isFinite(priceDollars) || priceDollars < 0) {
    throw new Error("Price must be zero or more.");
  }
  const priceCents = Math.round(priceDollars * 100);
  if (priceCents > 100000000) throw new Error("Price is too large.");

  const currency = form.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Currency must be a 3-letter code, such as USD.");
  }

  const quantityLimit = parsePositiveInteger(form.quantityLimit, "Quantity limit");
  const minPerOrder = parsePositiveInteger(form.minPerOrder, "Minimum per order") ?? 1;
  const maxPerOrder = parsePositiveInteger(form.maxPerOrder, "Maximum per order") ?? 10;
  if (maxPerOrder < minPerOrder) {
    throw new Error("Maximum per order must be at least the minimum per order.");
  }
  if (quantityLimit !== null && quantityLimit < minPerOrder) {
    throw new Error("Quantity limit must be at least the minimum per order.");
  }

  const salesStartAt = localInputToIso(form.salesStartAt);
  const salesEndAt = localInputToIso(form.salesEndAt);
  if (salesStartAt && salesEndAt && new Date(salesEndAt) <= new Date(salesStartAt)) {
    throw new Error("Sales end must be after sales start.");
  }

  const description = form.description.trim();
  if (description.length > 2000) {
    throw new Error("Description must be 2000 characters or fewer.");
  }

  return {
    ...EMPTY_EVENT_TICKET_TYPE,
    name,
    description: description || null,
    priceCents,
    currency,
    quantityLimit,
    minPerOrder,
    maxPerOrder,
    salesStartAt,
    salesEndAt,
    visibility: form.visibility,
    isActive: form.isActive,
  };
}

function formatSalesWindow(startsAt: string | null, endsAt: string | null): string {
  if (!startsAt && !endsAt) return "Always on sale";
  const format = (value: string | null) =>
    value ? new Date(value).toLocaleString("en-US") : "Open";
  return `${format(startsAt)} – ${format(endsAt)}`;
}

export default function HostTicketTypesPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const {
    ticketTypes,
    isLoading,
    error,
    refetch,
    createTicketType,
    updateTicketType,
    setTicketTypeActive,
    isSaving,
  } = useEventTicketTypes(eventId);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TicketTypeFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(ticketType: EventTicketType) {
    setEditingId(ticketType.id);
    setForm(formFromTicketType(ticketType));
    setFormError(null);
    setActionError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (isSaving) return;
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    let input: EventTicketTypeInput;
    try {
      input = formToInput(form);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Check the ticket type fields.");
      return;
    }
    try {
      if (editingId) {
        await updateTicketType({ ticketTypeId: editingId, input });
      } else {
        await createTicketType(input);
      }
      setFormOpen(false);
      setEditingId(null);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save this ticket type.");
    }
  }

  async function handleToggle(ticketType: EventTicketType) {
    setActionError(null);
    try {
      await setTicketTypeActive({
        ticketTypeId: ticketType.id,
        isActive: !ticketType.isActive,
      });
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : "Could not update this ticket type."
      );
    }
  }

  return (
    <div className="admin-shell">
      <div className="host-ticket-types">
        <HostBackLink to={`/host/events/${eventId}`}>Back to Event</HostBackLink>

        <div className="host-ticket-types__header">
          <div>
            <h1 className="host-ticket-types__title">Ticket Types</h1>
            <p className="host-ticket-types__subtitle">
              Create and manage the ticket options for this event.
            </p>
          </div>
          {!formOpen && (
            <button type="button" className="admin-btn admin-btn--primary" onClick={openCreate}>
              <Plus size={16} aria-hidden="true" />
              Add ticket type
            </button>
          )}
        </div>

        {formOpen && (
          <section className="host-ticket-types__form" aria-label="Ticket type form">
            <h2>{editingId ? "Edit ticket type" : "New ticket type"}</h2>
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
                    onChange={(e) =>
                      setForm({ ...form, isActive: e.target.value === "active" })
                    }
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
                <button
                  type="submit"
                  className="admin-btn admin-btn--primary"
                  disabled={isSaving}
                >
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
          </section>
        )}

        {isLoading && <AdminLoadingState message="Loading ticket types…" />}
        {error && <AdminErrorBanner message={error} onRetry={() => void refetch()} />}
        {actionError && <AdminErrorBanner message={actionError} />}

        {!isLoading && !error && ticketTypes.length === 0 && !formOpen && (
          <HostEmptyState>
            <p>No ticket types yet. Add your first ticket type to get started.</p>
          </HostEmptyState>
        )}

        {!isLoading && !error && ticketTypes.length > 0 && (
          <div className="host-ticket-types__list">
            {ticketTypes.map((ticketType) => (
              <article key={ticketType.id} className="host-ticket-type-card">
                <div className="host-ticket-type-card__top">
                  <h2 className="host-ticket-type-card__name">{ticketType.name}</h2>
                  <span className="admin-chip">
                    {ticketType.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="host-ticket-type-card__price">
                  {formatTicketPrice(ticketType.priceCents, ticketType.currency)}
                </p>
                {ticketType.description && (
                  <p className="host-ticket-type-card__meta">{ticketType.description}</p>
                )}
                <p className="host-ticket-type-card__meta">
                  Limit: {ticketType.quantityLimit ?? "Unlimited"} · Min {ticketType.minPerOrder} /
                  max {ticketType.maxPerOrder} per order
                </p>
                <p className="host-ticket-type-card__meta">
                  Sales: {formatSalesWindow(ticketType.salesStartAt, ticketType.salesEndAt)}
                </p>
                <p className="host-ticket-type-card__meta">
                  Visibility: {ticketType.visibility === "public" ? "Public" : "Hidden"}
                </p>
                <div className="host-ticket-type-card__actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => openEdit(ticketType)}
                    disabled={isSaving}
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Edit {ticketType.name}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => void handleToggle(ticketType)}
                    disabled={isSaving}
                  >
                    <Power size={14} aria-hidden="true" />
                    {ticketType.isActive ? "Disable" : "Enable"} {ticketType.name}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
