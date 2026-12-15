export interface AttendanceSummaryProps { checkedIn: number; total: number; }
export function AttendanceSummary({ checkedIn, total }: AttendanceSummaryProps) { return <div role="group" aria-label="Attendance"><span>{checkedIn}/{total} checked in</span></div>; }
export default AttendanceSummary;
