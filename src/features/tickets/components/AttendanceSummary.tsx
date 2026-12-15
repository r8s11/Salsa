export interface AttendanceSummaryProps {
  /** Every figure is supplied by the parent; an omitted one is left out. */
  confirmedRegistrations?: number;
  checkedIn?: number;
  expectedAttendees?: number;
  walkIns?: number;
  attendancePercent?: number;
  compact?: boolean;
}

export function AttendanceSummary({
  confirmedRegistrations,
  checkedIn,
  expectedAttendees,
  walkIns,
  attendancePercent,
  compact = false,
}: AttendanceSummaryProps) {
  const metrics: [string, number | undefined][] = [
    ["Confirmed registrations", confirmedRegistrations],
    ["Checked in", checkedIn],
    ["Expected attendees", expectedAttendees],
    ["Walk-ins", walkIns],
  ];
  const shown = metrics.filter(([, value]) => value !== undefined);
  const percent =
    attendancePercent !== undefined && Number.isFinite(attendancePercent)
      ? Math.min(100, Math.max(0, attendancePercent))
      : undefined;
  if (shown.length === 0 && percent === undefined) {
    return <p>No attendance figures yet.</p>;
  }
  return (
    <section aria-label="Attendance" data-compact={compact || undefined}>
      <dl>
        {shown.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {percent !== undefined && (
        <div>
          <div aria-hidden="true" style={{ height: 4, background: "currentColor", width: `${percent}%` }} />
          <p>{percent}% of expected attendees are checked in</p>
        </div>
      )}
    </section>
  );
}
export default AttendanceSummary;
