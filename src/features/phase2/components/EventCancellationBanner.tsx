
export interface EventCancellationBannerProps {
  [key: string]: unknown;
}

export function EventCancellationBanner(props: EventCancellationBannerProps = {}) {
  return <div data-component="EventCancellationBanner">{String(props.label ?? "EventCancellationBanner")}</div>;
}

export default EventCancellationBanner;
