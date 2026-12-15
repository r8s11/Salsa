export interface TicketDetailsProps { eventTitle: string; date: string; venue: string; }
export function TicketDetails({ eventTitle, date, venue }: TicketDetailsProps) { return <div><h3>{eventTitle}</h3><p>{date}</p><p>{venue}</p></div>; }
export default TicketDetails;
