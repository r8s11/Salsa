export interface GrowthOverviewDashboardProps { [key: string]: unknown; }

export function GrowthOverviewDashboard(props: GrowthOverviewDashboardProps = {}) {
  return <div data-component="GrowthOverviewDashboard">{String((props as {label?:unknown}).label ?? "GrowthOverviewDashboard")}</div>;
}

export default GrowthOverviewDashboard;
