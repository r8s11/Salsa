export interface AttributionFiltersProps { [key: string]: unknown; }

export function AttributionFilters(props: AttributionFiltersProps = {}) {
  return <div data-component="AttributionFilters">{String((props as {label?:unknown}).label ?? "AttributionFilters")}</div>;
}

export default AttributionFilters;
