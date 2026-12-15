import { TicketTypeCard, type TicketTypeAction } from "./TicketTypeCard";
import type { TicketAvailabilityState } from "./TicketAvailabilityBadge";
import type { TicketTypeVisibility } from "../model/ticketTypes";

export interface TicketTypeListItem {
  id: string;
  name: string;
  price: number | null;
  availability?: TicketAvailabilityState;
  visibility?: TicketTypeVisibility;
  sold?: number;
  total?: number;
  remaining?: number;
}

export interface TicketTypeListProps {
  items: TicketTypeListItem[];
  loading?: boolean;
  error?: string | null;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAdd?: () => void;
  onRetry?: () => void;
}

export function TicketTypeList({ items, loading = false, error = null, onEdit, onDelete, onAdd, onRetry }: TicketTypeListProps) {
  if (loading) {
    return (
      <p role="status" aria-live="polite">
        Loading ticket types…
      </p>
    );
  }
  if (error) {
    return (
      <div role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return (
    <section aria-label="Ticket types">
      {items.length === 0 ? (
        <p>No ticket types yet.</p>
      ) : (
        <ul>
          {items.map((i) => {
            const actions: TicketTypeAction[] = [];
            if (onEdit) actions.push({ label: `Edit ${i.name}`, onAction: () => onEdit(i.id) });
            if (onDelete) actions.push({ label: `Delete ${i.name}`, onAction: () => onDelete(i.id) });
            return (
              <li key={i.id} data-visibility={i.visibility ?? "public"}>
                <TicketTypeCard
                  name={i.name}
                  price={i.price}
                  availability={i.availability ?? "available"}
                  sold={i.sold}
                  total={i.total}
                  remaining={i.remaining}
                  variant="organizer"
                  actions={actions}
                />
                {i.visibility === "hidden" && <p>Hidden from attendees</p>}
              </li>
            );
          })}
        </ul>
      )}
      {onAdd && (
        <button type="button" onClick={onAdd}>
          Add ticket type
        </button>
      )}
    </section>
  );
}
export default TicketTypeList;
