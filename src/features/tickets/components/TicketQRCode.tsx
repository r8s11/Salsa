export interface TicketQRCodeProps { value: string; size?: number; }
export function TicketQRCode({ value, size = 120 }: TicketQRCodeProps) { return <div aria-label="Ticket QR code" data-value={value} style={{ width: size, height: size }} />; }
export default TicketQRCode;
