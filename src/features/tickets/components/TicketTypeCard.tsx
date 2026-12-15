import { TicketAvailabilityBadge } from "./TicketAvailabilityBadge";
export interface TicketTypeCardProps { name: string; price: number; currency?: string; available: number; total?: number; onSelect?: () => void; }
export function TicketTypeCard({ name, price, currency = "USD", available, total, onSelect }: TicketTypeCardProps) {
  return (
    <article>
      <h3>{name}</h3>
      <p>{currency} {price.toFixed(2)}</p>
      <TicketAvailabilityBadge available={available} total={total} />
      {onSelect && <button type="button" onClick={onSelect} disabled={available <= 0}>Select</button>}
    </article>
  );
}
export default TicketTypeCard;
