import { TicketAvailabilityBadge, type TicketAvailabilityState } from "./TicketAvailabilityBadge";
import { TicketCapacitySummary } from "./TicketCapacitySummary";

export interface TicketTypeAction {
  label: string;
  onAction: () => void;
}

export interface TicketTypeCardProps {
  name: string;
  price: number | null;
  currency?: string;
  description?: string;
  availability?: TicketAvailabilityState;
  salesWindowText?: string;
  sold?: number;
  total?: number;
  remaining?: number;
  /** Organizer view shows inventory details and actions; the public view does not. */
  variant?: "public" | "organizer";
  onSelect?: () => void;
  selected?: boolean;
  actions?: TicketTypeAction[];
}

export function TicketTypeCard({
  name,
  price,
  currency = "USD",
  description,
  availability = "available",
  salesWindowText,
  sold,
  total,
  remaining,
  variant = "public",
  onSelect,
  selected = false,
  actions = [],
}: TicketTypeCardProps) {
  const organizer = variant === "organizer";
  const soldOut = availability === "sold-out" || availability === "sales-ended";
  return (
    <article aria-selected={onSelect ? selected : undefined} data-variant={variant}>
      <h3 title={name}>{name}</h3>
      <p>{price === null ? "Price not set" : price === 0 ? "Free" : `${currency} ${price.toFixed(2)}`}</p>
      {description && <p>{description}</p>}
      <TicketAvailabilityBadge state={availability} size="compact" />
      {salesWindowText && <p>{salesWindowText}</p>}
      {organizer && (total !== undefined || sold !== undefined || remaining !== undefined) && (
        <TicketCapacitySummary sold={sold} capacity={total} remaining={remaining} title={`${name} inventory`} />
      )}
      {onSelect && (
        <button type="button" onClick={onSelect} disabled={soldOut} aria-pressed={selected}>
          {selected ? "Selected" : "Select"}
        </button>
      )}
      {organizer && actions.length > 0 && (
        <div role="group" aria-label={`${name} actions`}>
          {actions.map((action) => (
            <button key={action.label} type="button" onClick={action.onAction}>
              {action.label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
export default TicketTypeCard;
