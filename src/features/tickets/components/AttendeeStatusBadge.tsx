export type RegistrationState = "pending" | "confirmed" | "cancelled" | "expired";
export type AttendanceState = "not-checked-in" | "checked-in" | "check-in-reversed";

const REGISTRATION_LABELS: Record<RegistrationState, string> = {
  pending: "Registration pending",
  confirmed: "Registered",
  cancelled: "Registration cancelled",
  expired: "Registration expired",
};

const ATTENDANCE_LABELS: Record<AttendanceState, string> = {
  "not-checked-in": "Not checked in",
  "checked-in": "Checked in",
  "check-in-reversed": "Check-in reversed",
};

export interface AttendeeStatusBadgeProps {
  /** event_registrations.status, shown on its own. */
  registration?: RegistrationState | string;
  /** Door state from the check-in record, shown on its own. */
  attendance?: AttendanceState | string;
  compact?: boolean;
}

/**
 * Registration and attendance only. Payment belongs to the order and ticket
 * status to the ticket, so neither is folded in here.
 */
export function AttendeeStatusBadge({ registration, attendance, compact = false }: AttendeeStatusBadgeProps) {
  const regLabel =
    registration === undefined
      ? null
      : registration in REGISTRATION_LABELS
        ? REGISTRATION_LABELS[registration as RegistrationState]
        : "Registration state not known";
  const attLabel =
    attendance === undefined
      ? null
      : attendance in ATTENDANCE_LABELS
        ? ATTENDANCE_LABELS[attendance as AttendanceState]
        : "Check-in state not known";
  if (regLabel === null && attLabel === null) return null;
  return (
    <span data-compact={compact || undefined}>
      {regLabel && <span role="status">{regLabel}</span>}
      {regLabel && attLabel && <span aria-hidden="true"> · </span>}
      {attLabel && <span role="status">{attLabel}</span>}
    </span>
  );
}
export default AttendeeStatusBadge;
