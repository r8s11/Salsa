import { TicketStatusBadge } from "./TicketStatusBadge";
import { TicketDetails } from "./TicketDetails";
import { TicketQRCode } from "./TicketQRCode";
import { TicketDeliveryStatus } from "./TicketDeliveryStatus";
import { TicketDownloadAction } from "./TicketDownloadAction";
export interface TicketCardProps { eventTitle: string; date: string; venue: string; status: "valid" | "used" | "cancelled" | "expired"; delivery: "pending" | "sent" | "failed"; qrValue: string; onDownload?: () => void; }
export function TicketCard(p: TicketCardProps) { return (<article><TicketStatusBadge status={p.status} /><TicketDetails eventTitle={p.eventTitle} date={p.date} venue={p.venue} /><TicketQRCode value={p.qrValue} /><TicketDeliveryStatus status={p.delivery} />{p.onDownload && <TicketDownloadAction onDownload={p.onDownload} />}</article>); }
export default TicketCard;
