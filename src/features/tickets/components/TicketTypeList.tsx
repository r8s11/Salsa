import { TicketTypeCard } from "./TicketTypeCard";
export interface TLI { id: string; name: string; price: number; available: number; total?: number; }
export interface TicketTypeListProps { items: TLI[]; onEdit?: (id: string) => void; onDelete?: (id: string) => void; }
export function TicketTypeList({ items, onEdit, onDelete }: TicketTypeListProps) {
  if (items.length === 0) return <p>No ticket types</p>;
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id}>
          <TicketTypeCard name={i.name} price={i.price} availability={i.available <= 0 ? "sold-out" : "available"} />
          {onEdit && <button type="button" onClick={() => onEdit(i.id)}>Edit</button>}
          {onDelete && <button type="button" onClick={() => onDelete(i.id)}>Delete</button>}
        </li>
      ))}
    </ul>
  );
}
export default TicketTypeList;
