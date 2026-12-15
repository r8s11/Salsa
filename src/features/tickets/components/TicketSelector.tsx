import { TicketTypeCard } from "./TicketTypeCard";
export interface TSOption { id: string; name: string; price: number; available: number; total?: number; }
export interface TicketSelectorProps { options: TSOption[]; selectedId: string | null; onSelect: (id: string) => void; }
export function TicketSelector({ options, selectedId, onSelect }: TicketSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Tickets">
      {options.map((o) => (
        <TicketTypeCard key={o.id} name={o.name} price={o.price} availability={o.available <= 0 ? "sold-out" : "available"} onSelect={() => onSelect(o.id)} />
      ))}
      {selectedId && <p>Selected: {selectedId}</p>}
    </div>
  );
}
export default TicketSelector;
