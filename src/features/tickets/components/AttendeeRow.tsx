import { AttendeeStatusBadge } from "./AttendeeStatusBadge";
export interface AttendeeRowProps { name: string; email: string; status: string; }
export function AttendeeRow({ name, email, status }: AttendeeRowProps) { return <tr><td>{name}</td><td>{email}</td><td><AttendeeStatusBadge status={status} /></td></tr>; }
export default AttendeeRow;
