import { TicketTypeCard } from "./TicketTypeCard";
export interface TSOption { id: string; name: string; price: number; available: number; total?: number; }
export interface TicketSelectorProps { options: TSOption[]; selectedId: string | null; onSelect: (id: string) => void; }
export function TicketSelector({ options, selectedId, onSelect }: TicketSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Tickets">
      {options.map((o) => (
        <TicketTypeCard key={o.id} name={o.name} price={o.price} available={o.available} total={o.total} onSelect={() => onSelect(o.id)} />
      ))}
      {selectedId && <p>Selected: {selectedId}</p>}
    </div>
  );
}
export default TicketSelector;
