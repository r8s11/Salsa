export interface FilterDimension {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  /** A date dimension renders two date inputs instead of a select. */
  kind?: "select" | "date-range";
}

export type AttributionFilterValues = Record<string, string>;

export interface AttributionFiltersProps {
  dimensions: FilterDimension[];
  values: AttributionFilterValues;
  onChange: (values: AttributionFilterValues) => void;
  /** Renders the controls inside a toggleable drawer for phones. */
  compact?: boolean;
}

export function activeFilters(dimensions: FilterDimension[], values: AttributionFilterValues) {
  return dimensions.filter((d) => (values[d.key] ?? "") !== "");
}

export function AttributionFilters({ dimensions, values, onChange, compact = false }: AttributionFiltersProps) {
  const active = activeFilters(dimensions, values);
  const set = (key: string, value: string) => onChange({ ...values, [key]: value });
  const controls = (
    <div role="group" aria-label="Attribution filters">
      {dimensions.map((d) => {
        const id = `filter-${d.key}`;
        return (
          <div key={d.key}>
            <label htmlFor={id}>{d.label}</label>
            {d.kind === "date-range" ? (
              <input id={id} type="date" value={values[d.key] ?? ""} onChange={(e) => set(d.key, e.target.value)} />
            ) : (
              <select id={id} value={values[d.key] ?? ""} onChange={(e) => set(d.key, e.target.value)}>
                <option value="">Any</option>
                {d.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        );
      })}
      <button type="button" disabled={active.length === 0} onClick={() => onChange({})}>
        Clear all
      </button>
    </div>
  );
  return (
    <section aria-label="Filters">
      <p>{active.length === 0 ? "No filters applied" : `${active.length} filter${active.length === 1 ? "" : "s"} applied`}</p>
      {active.length > 0 && (
        <ul aria-label="Active filters">
          {active.map((d) => {
            const option = d.options.find((o) => o.value === values[d.key]);
            return (
              <li key={d.key}>
                {d.label}: {option?.label ?? values[d.key]}{" "}
                <button type="button" aria-label={`Remove ${d.label} filter`} onClick={() => set(d.key, "")}>
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {compact ? (
        <details>
          <summary>Filters</summary>
          {controls}
        </details>
      ) : (
        controls
      )}
    </section>
  );
}
export default AttributionFilters;
