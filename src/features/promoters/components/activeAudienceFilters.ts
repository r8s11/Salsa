import type { AudienceFilterDimension, AudienceFilterValues } from "./AudienceFilters";

export function activeAudienceFilters(dimensions: AudienceFilterDimension[], values: AudienceFilterValues) {
  return dimensions.flatMap((d) => (values[d.key] ?? []).map((v) => ({ dimension: d, option: d.options.find((o) => o.value === v), value: v })));
}
