export interface AudienceFiltersProps { [key: string]: unknown; }

export function AudienceFilters(props: AudienceFiltersProps = {}) {
  return <div data-component="AudienceFilters">{String((props as {label?:unknown}).label ?? "AudienceFilters")}</div>;
}

export default AudienceFilters;
