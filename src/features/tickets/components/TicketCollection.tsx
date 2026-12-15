import { TicketCard } from "./TicketCard";
export interface TicketCollectionProps { tickets: { eventTitle: string; date: string; venue: string; status: "valid" | "used" | "cancelled" | "expired"; delivery: "pending" | "sent" | "failed"; qrValue: string }[]; }
export function TicketCollection({ tickets }: TicketCollectionProps) { if (tickets.length === 0) return <p>No tickets</p>; return <div>{tickets.map((t, i) => <TicketCard key={i} {...t} />)}</div>; }
export default TicketCollection;
