export interface PromoterProgramOverviewProps { [key: string]: unknown; }

export function PromoterProgramOverview(props: PromoterProgramOverviewProps = {}) {
  return <div data-component="PromoterProgramOverview">{String((props as {label?:unknown}).label ?? "PromoterProgramOverview")}</div>;
}

export default PromoterProgramOverview;
