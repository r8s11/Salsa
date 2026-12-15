import { AttendeeStatusBadge } from "./AttendeeStatusBadge";
export interface AttendeeRowProps { name: string; email: string; registration?: string; attendance?: string; }
export function AttendeeRow({ name, email, registration, attendance }: AttendeeRowProps) { return <tr><td>{name}</td><td>{email}</td><td><AttendeeStatusBadge registration={registration} attendance={attendance} compact /></td></tr>; }
export default AttendeeRow;
