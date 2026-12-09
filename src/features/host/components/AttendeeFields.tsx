import {
  ATTENDEE_CATEGORY_OPTIONS,
  ATTENDEE_LIMITS,
  clampPartySize,
  type AttendeeCategory,
} from "../model/attendance";
import "./attendeeForm.css";

export interface AttendeeFormValue {
  displayName: string;
  email: string;
  category: AttendeeCategory;
  partySize: number;
  notes: string;
}

interface AttendeeFieldsProps {
  value: AttendeeFormValue;
  onChange: (next: AttendeeFormValue) => void;
  disabled?: boolean;
}

/** The editable fields of one roster row, shared by the add and edit forms. */
export default function AttendeeFields({ value, onChange, disabled }: AttendeeFieldsProps) {
  const set = <K extends keyof AttendeeFormValue>(key: K, next: AttendeeFormValue[K]) =>
    onChange({ ...value, [key]: next });

  return (
    <>
      <div className="attendee-form__row">
        <label className="attendee-form__field">
          <span className="attendee-form__label">Name *</span>
          <input
            type="text"
            value={value.displayName}
            onChange={(e) => set("displayName", e.target.value)}
            required
            maxLength={ATTENDEE_LIMITS.nameMax}
            className="attendee-form__input"
            placeholder="Display name"
            disabled={disabled}
          />
        </label>

        <label className="attendee-form__field">
          <span className="attendee-form__label">Email</span>
          <input
            type="email"
            value={value.email}
            onChange={(e) => set("email", e.target.value)}
            maxLength={ATTENDEE_LIMITS.emailMax}
            className="attendee-form__input"
            placeholder="Optional"
            disabled={disabled}
          />
        </label>
      </div>

      <div className="attendee-form__row">
        <label className="attendee-form__field">
          <span className="attendee-form__label">Category</span>
          <select
            value={value.category}
            onChange={(e) => set("category", e.target.value as AttendeeCategory)}
            className="attendee-form__select"
            disabled={disabled}
          >
            {ATTENDEE_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="attendee-form__field">
          <span className="attendee-form__label">Party Size</span>
          <input
            type="number"
            value={value.partySize}
            onChange={(e) => set("partySize", clampPartySize(Number(e.target.value)))}
            min={ATTENDEE_LIMITS.partySizeMin}
            max={ATTENDEE_LIMITS.partySizeMax}
            className="attendee-form__input"
            disabled={disabled}
          />
        </label>

        <label className="attendee-form__field attendee-form__field--wide">
          <span className="attendee-form__label">Notes</span>
          <input
            type="text"
            value={value.notes}
            onChange={(e) => set("notes", e.target.value)}
            maxLength={ATTENDEE_LIMITS.notesMax}
            className="attendee-form__input"
            placeholder="Optional"
            disabled={disabled}
          />
        </label>
      </div>
    </>
  );
}
