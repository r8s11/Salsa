import { useEffect, useRef, useState } from "react";

export interface AudienceSearchProps {
  value: string;
  onChange: (value: string) => void;
  /** Milliseconds to wait before calling onChange; 0 searches on every keystroke. */
  debounceMs?: number;
  loading?: boolean;
  /** The parent's matching count or suggestion list, shown only when supplied. */
  matchCount?: number;
  suggestions?: string[];
  onSuggestionSelect?: (value: string) => void;
  label?: string;
  placeholder?: string;
}

export function AudienceSearch({
  value,
  onChange,
  debounceMs = 300,
  loading = false,
  matchCount,
  suggestions,
  onSuggestionSelect,
  label = "Search contacts",
  placeholder = "Name, email or tag",
}: AudienceSearchProps) {
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastValue, setLastValue] = useState(value);
  if (lastValue !== value) {
    setLastValue(value);
    setText(value);
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const update = (next: string) => {
    setText(next);
    if (timer.current) clearTimeout(timer.current);
    if (debounceMs <= 0) onChange(next);
    else timer.current = setTimeout(() => onChange(next), debounceMs);
  };
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    setText("");
    onChange("");
  };
  const noResults = !loading && matchCount === 0 && text.trim() !== "";
  return (
    <div role="search" aria-label="Audience search">
      <label htmlFor="audience-search-input">{label}</label>
      <input
        id="audience-search-input"
        type="search"
        value={text}
        placeholder={placeholder}
        aria-describedby={noResults ? "audience-search-empty" : undefined}
        onChange={(e) => update(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && text) {
            e.preventDefault();
            clear();
          }
        }}
      />
      {text && (
        <button type="button" onClick={clear} aria-label="Clear search">
          ×
        </button>
      )}
      {loading && <span role="status">Searching…</span>}
      {!loading && matchCount != null && (
        <span role="status">
          {matchCount === 1 ? "1 match" : `${matchCount} matches`}
        </span>
      )}
      {noResults && <p id="audience-search-empty">No contacts match “{text}”.</p>}
      {suggestions && suggestions.length > 0 && (
        <ul aria-label="Suggestions">
          {suggestions.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => {
                  if (onSuggestionSelect) onSuggestionSelect(s);
                  else update(s);
                }}
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
export default AudienceSearch;
