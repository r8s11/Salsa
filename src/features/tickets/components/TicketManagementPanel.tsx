import { TicketTypeList } from "./TicketTypeList";
import { TicketCapacitySummary } from "./TicketCapacitySummary";
export interface TicketManagementPanelProps { items: { id: string; name: string; price: number; available: number; total?: number }[]; sold: number; capacity: number; onAdd?: () => void; }
export function TicketManagementPanel({ items, sold, capacity, onAdd }: TicketManagementPanelProps) {
  return (
    <section>
      <TicketCapacitySummary sold={sold} capacity={capacity} />
      <TicketTypeList items={items} />
      {onAdd && <button type="button" onClick={onAdd}>Add ticket type</button>}
    </section>
  );
}
export default TicketManagementPanel;
