import { AttendeeRow } from "./AttendeeRow";
export interface AttendeeTableProps { rows: { name: string; email: string; status: string }[]; }
export function AttendeeTable({ rows }: AttendeeTableProps) { return <table><tbody>{rows.map((r, i) => <AttendeeRow key={i} {...r} />)}</tbody></table>; }
export default AttendeeTable;
