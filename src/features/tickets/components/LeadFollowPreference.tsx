import { useId } from "react";

export type DancePreference = "Lead" | "Follow" | "Either" | "No preference";

export interface LeadFollowPreferenceProps {
  value: DancePreference | null;
  onChange: (value: DancePreference | null) => void;
  /** Supplied by the event's registration configuration; with no options the field is hidden. */
  options?: readonly DancePreference[];
  disabled?: boolean;
  error?: string | null;
}

export function LeadFollowPreference({
  value,
  onChange,
  options = [],
  disabled = false,
  error = null,
}: LeadFollowPreferenceProps) {
  const id = useId();
  if (options.length === 0) return null;
  return (
    <fieldset disabled={disabled} aria-describedby={error ? `${id}-error` : `${id}-help`}>
      <legend>Dance preference (optional)</legend>
      <p id={`${id}-help`}>This only helps organizers plan workshops. Skip it if you like.</p>
      {options.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={id}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {option}
        </label>
      ))}
      {value !== null && (
        <button type="button" disabled={disabled} onClick={() => onChange(null)}>
          Clear
        </button>
      )}
      {error && (
        <p id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
export default LeadFollowPreference;
