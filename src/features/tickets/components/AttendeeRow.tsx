import { AttendeeStatusBadge } from "./AttendeeStatusBadge";

export interface AttendeeRowAction {
  label: string;
  onAction: () => void;
}

export interface AttendeeRowProps {
  name: string;
  /** Shown only when the parent includes it in the contract. */
  email?: string;
  ticketType?: string;
  registration?: string;
  attendance?: string;
  /** Preformatted by the parent (checked in at, registered at). */
  timestampLabel?: string;
  selected?: boolean;
  onSelect?: () => void;
  actions?: AttendeeRowAction[];
  compact?: boolean;
}

export function AttendeeRow({
  name,
  email,
  ticketType,
  registration,
  attendance,
  timestampLabel,
  selected = false,
  onSelect,
  actions = [],
  compact = false,
}: AttendeeRowProps) {
  return (
    <tr aria-selected={onSelect ? selected : undefined} data-compact={compact || undefined}>
      {onSelect && (
        <td>
          <input
            type="checkbox"
            checked={selected}
            aria-label={`Select ${name}`}
            onChange={onSelect}
          />
        </td>
      )}
      <td title={name}>{name}</td>
      {!compact && <td>{email ?? ""}</td>}
      {!compact && <td>{ticketType ?? ""}</td>}
      <td>
        <AttendeeStatusBadge registration={registration} attendance={attendance} compact />
      </td>
      {!compact && <td>{timestampLabel ?? ""}</td>}
      {actions.length > 0 && (
        <td>
          {actions.map((action) => (
            <button key={action.label} type="button" onClick={action.onAction}>
              {action.label}
            </button>
          ))}
        </td>
      )}
    </tr>
  );
}
export default AttendeeRow;
