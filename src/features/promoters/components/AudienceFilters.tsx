import { activeAudienceFilters } from "./activeAudienceFilters";

export interface AudienceFilterOption {
  value: string;
  label: string;
  /** For a consent dimension: what choosing this option actually means. */
  consentNote?: string;
}

export interface AudienceFilterDimension {
  key: string;
  label: string;
  options: AudienceFilterOption[];
}

export type AudienceFilterValues = Record<string, string[]>;

export interface AudienceFiltersProps {
  dimensions: AudienceFilterDimension[];
  values: AudienceFilterValues;
  onChange: (values: AudienceFilterValues) => void;
  compact?: boolean;
}

export function AudienceFilters({ dimensions, values, onChange, compact = false }: AudienceFiltersProps) {
  const active = activeAudienceFilters(dimensions, values);
  const toggle = (key: string, value: string) => {
    const current = values[key] ?? [];
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    onChange({ ...values, [key]: next });
  };
  const controls = (
    <div role="group" aria-label="Audience filters">
      {dimensions.map((d) => (
        <fieldset key={d.key}>
          <legend>{d.label}</legend>
          {d.key === "consent" && <p>These options describe consent records. Choosing one does not give anyone consent to be contacted.</p>}
          {d.options.map((o) => (
            <label key={o.value}>
              <input type="checkbox" checked={(values[d.key] ?? []).includes(o.value)} onChange={() => toggle(d.key, o.value)} />
              {o.label}
              {o.consentNote && ` (${o.consentNote})`}
            </label>
          ))}
        </fieldset>
      ))}
      <button type="button" disabled={active.length === 0} onClick={() => onChange({})}>
        Clear all filters
      </button>
    </div>
  );
  return (
    <section aria-label="Audience filters">
      <p>{active.length === 0 ? "No filters applied" : `${active.length} filter${active.length === 1 ? "" : "s"} applied`}</p>
      {active.length > 0 && (
        <ul aria-label="Active filters">
          {active.map(({ dimension, option, value }) => (
            <li key={`${dimension.key}:${value}`}>
              {dimension.label}: {option?.label ?? value}{" "}
              <button type="button" aria-label={`Remove ${dimension.label} filter ${option?.label ?? value}`} onClick={() => toggle(dimension.key, value)}>
                ×
              </button>
            </li>
          ))}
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
export default AudienceFilters;
