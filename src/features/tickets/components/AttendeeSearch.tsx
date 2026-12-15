import { useId } from "react";

export interface AttendeeSearchProps {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  label?: string;
  placeholder?: string;
  helpText?: string;
  loading?: boolean;
  disabled?: boolean;
}

/** Controlled search box. It delivers the query only through onChange. */
export function AttendeeSearch({
  value,
  onChange,
  onClear,
  label = "Search attendees",
  placeholder = "Name or email",
  helpText,
  loading = false,
  disabled = false,
}: AttendeeSearchProps) {
  const id = useId();
  const inputId = `${id}-search`;
  const describedBy = helpText ? `${inputId}-help` : undefined;
  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        type="search"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            (onClear ?? (() => onChange("")))();
          }
        }}
      />
      {value && (
        <button type="button" disabled={disabled} onClick={onClear ?? (() => onChange(""))}>
          Clear
        </button>
      )}
      {loading && (
        <span role="status" aria-live="polite">
          Searching…
        </span>
      )}
      {helpText && <p id={`${inputId}-help`}>{helpText}</p>}
    </div>
  );
}
export default AttendeeSearch;
