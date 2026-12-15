import type { TicketAvailabilityState } from "./TicketAvailabilityBadge";
import { TicketQuantitySelector } from "./TicketQuantitySelector";
import { TicketTypeCard } from "./TicketTypeCard";

export interface TicketSelectorOption {
  id: string;
  name: string;
  price: number | null;
  currency?: string;
  description?: string;
  availability?: TicketAvailabilityState;
  salesWindowText?: string;
  min?: number;
  max?: number;
  quantity?: number;
}

export interface TicketSelectorProps {
  options: TicketSelectorOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onQuantityChange?: (id: string, quantity: number) => void;
  disabled?: boolean;
}

export function TicketSelector({ options, selectedId, onSelect, onQuantityChange, disabled = false }: TicketSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Tickets">
      {options.map((o) => {
        const soldOut = o.availability === "sold-out" || o.availability === "sales-ended";
        return (
          <div key={o.id}>
            <TicketTypeCard
              name={o.name}
              price={o.price}
              currency={o.currency}
              description={o.description}
              availability={o.availability ?? "available"}
              salesWindowText={o.salesWindowText}
              selected={selectedId === o.id}
              onSelect={soldOut ? undefined : () => onSelect(o.id)}
            />
            {selectedId === o.id && onQuantityChange && (
              <TicketQuantitySelector
                value={o.quantity ?? o.min ?? 1}
                min={o.min}
                max={o.max}
                availability={o.availability}
                disabled={disabled}
                onChange={(quantity) => onQuantityChange(o.id, quantity)}
              />
            )}
          </div>
        );
      })}
      {options.length === 0 && <p>No tickets are offered for this event.</p>}
    </div>
  );
}
export default TicketSelector;
