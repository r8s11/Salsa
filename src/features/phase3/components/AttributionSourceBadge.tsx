export interface AttributionSourceBadgeProps { [key: string]: unknown; }

export function AttributionSourceBadge(props: AttributionSourceBadgeProps = {}) {
  return <div data-component="AttributionSourceBadge">{String((props as {label?:unknown}).label ?? "AttributionSourceBadge")}</div>;
}

export default AttributionSourceBadge;
