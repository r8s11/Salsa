export interface AudienceOverviewProps { [key: string]: unknown; }

export function AudienceOverview(props: AudienceOverviewProps = {}) {
  return <div data-component="AudienceOverview">{String((props as {label?:unknown}).label ?? "AudienceOverview")}</div>;
}

export default AudienceOverview;
