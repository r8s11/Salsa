export interface TicketAvailabilityBadgeProps { available: number; total?: number; }
export function TicketAvailabilityBadge({ available, total }: TicketAvailabilityBadgeProps) {
  const soldOut = available <= 0;
  return <span role="status" aria-label={soldOut ? "Sold out" : `${available} available`}>{soldOut ? "Sold out" : total ? `${available}/${total}` : `${available} left`}</span>;
}
export default TicketAvailabilityBadge;
