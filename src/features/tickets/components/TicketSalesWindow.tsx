import { useId } from "react";

export interface TicketSalesWindowProps {
  startsAt: string | null;
  endsAt: string | null;
  onChange: (s: string | null, e: string | null) => void;
  timeZone?: string;
  startError?: string | null;
  endError?: string | null;
  helperText?: string;
  disabled?: boolean;
}

export function TicketSalesWindow({
  startsAt,
  endsAt,
  onChange,
  timeZone,
  startError = null,
  endError = null,
  helperText,
  disabled = false,
}: TicketSalesWindowProps) {
  const id = useId();
  const startId = `${id}-start`;
  const endId = `${id}-end`;
  return (
    <fieldset className="ticket-sales-window" disabled={disabled}>
      <legend>Sales window</legend>
      {timeZone && <p>Times are in {timeZone}.</p>}
      <label htmlFor={startId}>
        On sale from
        <input
          id={startId}
          type="datetime-local"
          value={startsAt ?? ""}
          aria-invalid={!!startError}
          aria-describedby={startError ? `${startId}-error` : undefined}
          onChange={(e) => onChange(e.target.value || null, endsAt)}
        />
      </label>
      {!startsAt && <p>On sale immediately.</p>}
      {startError && (
        <p id={`${startId}-error`} role="alert">
          {startError}
        </p>
      )}
      <label htmlFor={endId}>
        Until
        <input
          id={endId}
          type="datetime-local"
          value={endsAt ?? ""}
          aria-invalid={!!endError}
          aria-describedby={endError ? `${endId}-error` : undefined}
          onChange={(e) => onChange(startsAt, e.target.value || null)}
        />
      </label>
      {endError && (
        <p id={`${endId}-error`} role="alert">
          {endError}
        </p>
      )}
      {helperText && !startError && !endError && <p>{helperText}</p>}
    </fieldset>
  );
}
export default TicketSalesWindow;
