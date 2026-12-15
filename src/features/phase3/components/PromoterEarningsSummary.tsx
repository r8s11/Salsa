export interface PromoterEarningsSummaryProps { [key: string]: unknown; }

export function PromoterEarningsSummary(props: PromoterEarningsSummaryProps = {}) {
  return <div data-component="PromoterEarningsSummary">{String((props as {label?:unknown}).label ?? "PromoterEarningsSummary")}</div>;
}

export default PromoterEarningsSummary;
