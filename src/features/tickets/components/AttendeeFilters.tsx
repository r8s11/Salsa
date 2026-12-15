export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterGroup {
  /** One of the approved guest-list filters: registration-state, ticket-type, check-in, date-range. */
  id: string;
  label: string;
  options: FilterOption[];
}

export type FilterSelection = Record<string, string | null>;

export interface AttendeeFiltersProps {
  groups: FilterGroup[];
  selection: FilterSelection;
  onChange: (selection: FilterSelection) => void;
  layout?: "toolbar" | "compact";
}

export function AttendeeFilters({ groups, selection, onChange, layout = "toolbar" }: AttendeeFiltersProps) {
  const active = groups.filter((group) => selection[group.id]);
  const set = (id: string, value: string) => onChange({ ...selection, [id]: value || null });
  return (
    <section aria-label="Attendee filters" data-layout={layout}>
      {groups.map((group) => {
        const id = `filter-${group.id}`;
        return (
          <div key={group.id}>
            <label htmlFor={id}>{group.label}</label>
            <select id={id} value={selection[group.id] ?? ""} onChange={(e) => set(group.id, e.target.value)}>
              <option value="">All</option>
              {group.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        );
      })}
      <p aria-live="polite">{active.length === 0 ? "No filters applied" : `${active.length} filter${active.length === 1 ? "" : "s"} applied`}</p>
      {active.length > 0 && (
        <button type="button" onClick={() => onChange({})}>
          Clear all
        </button>
      )}
    </section>
  );
}
export default AttendeeFilters;
