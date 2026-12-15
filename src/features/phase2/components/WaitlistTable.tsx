
export interface WaitlistTableProps {
  [key: string]: unknown;
}

export function WaitlistTable(props: WaitlistTableProps = {}) {
  return <div data-component="WaitlistTable">{String(props.label ?? "WaitlistTable")}</div>;
}

export default WaitlistTable;
