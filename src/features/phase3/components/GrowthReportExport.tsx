export interface GrowthReportExportProps { [key: string]: unknown; }

export function GrowthReportExport(props: GrowthReportExportProps = {}) {
  return <div data-component="GrowthReportExport">{String((props as {label?:unknown}).label ?? "GrowthReportExport")}</div>;
}

export default GrowthReportExport;
