export interface SMSPerformanceSummaryProps { [key: string]: unknown; }

export function SMSPerformanceSummary(props: SMSPerformanceSummaryProps = {}) {
  return <div data-component="SMSPerformanceSummary">{String((props as {label?:unknown}).label ?? "SMSPerformanceSummary")}</div>;
}

export default SMSPerformanceSummary;
