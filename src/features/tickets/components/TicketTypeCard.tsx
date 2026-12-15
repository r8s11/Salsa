import { TicketAvailabilityBadge, type TicketAvailabilityState } from "./TicketAvailabilityBadge";
export interface TicketTypeCardProps { name: string; price: number; currency?: string; available: number; total?: number; availability?: TicketAvailabilityState; onSelect?: () => void; }
export function TicketTypeCard({ name, price, currency = "USD", available, total, availability, onSelect }: TicketTypeCardProps) {
  return (
    <article>
      <h3>{name}</h3>
      <p>{currency} {price.toFixed(2)}</p>
      <TicketAvailabilityBadge state={availability ?? (available <= 0 ? "sold-out" : "available")} detail={total ? `${available}/${total}` : undefined} size="compact" />
      {onSelect && <button type="button" onClick={onSelect} disabled={available <= 0}>Select</button>}
    </article>
  );
}
export default TicketTypeCard;
