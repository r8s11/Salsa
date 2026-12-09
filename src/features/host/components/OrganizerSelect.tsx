interface OrganizerOption {
  organizerId: string;
  organizerName: string;
}

interface OrganizerSelectProps {
  organizers: readonly OrganizerOption[];
  value: string;
  onChange: (organizerId: string) => void;
  /** Visible label. Omit when the surrounding card already names the field. */
  label?: string;
  /** Names the select when there is no visible label. */
  ariaLabel?: string;
  /** Id of an existing label element, e.g. a card's own heading. */
  ariaLabelledBy?: string;
  /** First, empty option. Omit when a choice is always required. */
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

/**
 * The organizer picker shared by My Events, Organization, Import and Create.
 * Renders the label and the select only, so each page keeps its own card and
 * layout around them.
 */
export default function OrganizerSelect({
  organizers,
  value,
  onChange,
  label,
  ariaLabel,
  ariaLabelledBy,
  placeholder,
  id,
  disabled,
  required,
  className,
}: OrganizerSelectProps) {
  return (
    <>
      {label && <label htmlFor={id}>{label}</label>}
      <select
        id={id}
        className={className}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label ? undefined : ariaLabel}
        aria-labelledby={label ? undefined : ariaLabelledBy}
        disabled={disabled}
        required={required}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {organizers.map((organizer) => (
          <option key={organizer.organizerId} value={organizer.organizerId}>
            {organizer.organizerName}
          </option>
        ))}
      </select>
    </>
  );
}
