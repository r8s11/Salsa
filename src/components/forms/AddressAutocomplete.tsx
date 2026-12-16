import { useId, useRef, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { suggestAddresses, type AddressSuggestion } from "../../features/metros/model/addressSuggestions";
import type { CityLookupEntry } from "../../features/metros/model/cityLookup";
import "./AddressAutocomplete.css";

interface AddressAutocompleteProps {
  label: string;
  /** Registered metro catalog, from useMetros(). */
  catalog: ReadonlyArray<CityLookupEntry>;
  /** Ranked first when scores tie. */
  preferredMetro?: string | null;
  /** Structured fields for the form, after the visitor picks one. */
  onSelect: (suggestion: AddressSuggestion) => void;
  /** Typed text, so a form can keep its own state. */
  value: string;
  onChange: (value: string) => void;
  /** Optional helper under the input. */
  hint?: string;
  /** Stable field id and error description supplied by an enclosing form. */
  inputProps?: Pick<
    InputHTMLAttributes<HTMLInputElement>,
    "id" | "aria-invalid" | "aria-describedby"
  >;
  disabled?: boolean;
}

/**
 * One accessible address combobox for every location form (session 429).
 *
 * WAI-ARIA combobox pattern: role="combobox" on the input, aria-expanded,
 * aria-controls, aria-autocomplete="list" and aria-activedescendant; the list
 * is a listbox of options; ArrowUp/Down/Enter/Escape are handled, and blur
 * closes the list. Suggestions are local (no provider call while typing), and
 * the visitor can always keep typing a correction instead of selecting.
 */
export default function AddressAutocomplete({
  label,
  catalog,
  preferredMetro = null,
  onSelect,
  value,
  onChange,
  hint,
  inputProps,
  disabled = false,
}: AddressAutocompleteProps) {
  const id = useId();
  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const inputId = inputProps?.id ?? `${id}-input`;
  const describedBy = [inputProps?.["aria-describedby"], hint ? hintId : null]
    .filter(Boolean)
    .join(" ");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  // Focusing after a pick must not reopen the list it just closed.
  const suppressOpen = useRef(false);

  const suggestions = open && value.trim() ? suggestAddresses(value, catalog, { preferredMetro }) : [];

  const choose = (suggestion: AddressSuggestion) => {
    onSelect(suggestion);
    setOpen(false);
    setActive(-1);
    suppressOpen.current = true;
    inputRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else setActive((current) => (current + 1) % Math.max(suggestions.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
    } else if (event.key === "Enter" && open && active >= 0 && suggestions[active]) {
      event.preventDefault();
      choose(suggestions[active]);
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
    }
  };

  return (
    <div className="address-autocomplete">
      <label htmlFor={inputId} className="address-autocomplete__label">
        {label}
      </label>
      <input
        {...inputProps}
        id={inputId}
        aria-describedby={describedBy || undefined}
        ref={inputRef}
        className="address-autocomplete__input"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${id}-option-${active}` : undefined}
        autoComplete="off"
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => {
          if (suppressOpen.current) suppressOpen.current = false;
          else setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {hint && <p id={hintId} className="address-autocomplete__hint">{hint}</p>}
      <ul id={listId} role="listbox" aria-label={`${label} suggestions`} className="address-autocomplete__list" hidden={!(open && suggestions.length)}>
        {suggestions.map((suggestion, index) => (
          <li
            id={`${id}-option-${index}`}
            key={suggestion.id}
            role="option"
            aria-selected={active === index}
            className="address-autocomplete__option"
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setActive(index)}
            onClick={() => choose(suggestion)}
          >
            <span>{suggestion.label}</span>
            {suggestion.detail && <small>{suggestion.detail}</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}
