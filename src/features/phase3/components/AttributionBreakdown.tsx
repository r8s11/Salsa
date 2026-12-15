export interface AttributionBreakdownProps { [key: string]: unknown; }

export function AttributionBreakdown(props: AttributionBreakdownProps = {}) {
  return <div data-component="AttributionBreakdown">{String((props as {label?:unknown}).label ?? "AttributionBreakdown")}</div>;
}

export default AttributionBreakdown;
