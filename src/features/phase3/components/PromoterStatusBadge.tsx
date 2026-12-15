export interface PromoterStatusBadgeProps { status: string; }
export function PromoterStatusBadge({ status = "" }: PromoterStatusBadgeProps = {}) { return <span role="status">{status || "unknown"}</span>; }
export default PromoterStatusBadge;
