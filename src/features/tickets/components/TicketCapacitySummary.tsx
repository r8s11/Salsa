export interface TicketCapacitySummaryProps { sold: number; capacity: number; }
export function TicketCapacitySummary({ sold, capacity }: TicketCapacitySummaryProps) {
  const pct = capacity > 0 ? Math.round((sold / capacity) * 100) : 0;
  return <div role="group" aria-label="Capacity"><span>{sold} / {capacity}</span><span>{pct}%</span></div>;
}
export default TicketCapacitySummary;
