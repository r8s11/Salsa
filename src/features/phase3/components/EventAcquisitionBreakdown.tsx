export interface EventAcquisitionBreakdownProps { [key: string]: unknown; }

export function EventAcquisitionBreakdown(props: EventAcquisitionBreakdownProps = {}) {
  return <div data-component="EventAcquisitionBreakdown">{String((props as {label?:unknown}).label ?? "EventAcquisitionBreakdown")}</div>;
}

export default EventAcquisitionBreakdown;
