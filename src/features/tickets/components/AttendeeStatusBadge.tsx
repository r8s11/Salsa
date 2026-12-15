export interface AttendeeStatusBadgeProps { status: string; }
export function AttendeeStatusBadge({ status }: AttendeeStatusBadgeProps) { return <span role="status">{status}</span>; }
export default AttendeeStatusBadge;
