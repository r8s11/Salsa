export interface SalesAttributionTableProps { [key: string]: unknown; }

export function SalesAttributionTable(props: SalesAttributionTableProps = {}) {
  return <div data-component="SalesAttributionTable">{String((props as {label?:unknown}).label ?? "SalesAttributionTable")}</div>;
}

export default SalesAttributionTable;
