import type { AttributionFilterValues, FilterDimension } from "./AttributionFilters";

export function activeFilters(dimensions: FilterDimension[], values: AttributionFilterValues) {
  return dimensions.filter((d) => (values[d.key] ?? "") !== "");
}
