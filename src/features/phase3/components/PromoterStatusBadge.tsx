export interface PromoterStatusBadgeProps { status: string; }
export function PromoterStatusBadge({ status = "" }: Partial<PromoterStatusBadgeProps> = {}) { return <span role="status">{status || "unknown"}</span>; }
export default PromoterStatusBadge;
