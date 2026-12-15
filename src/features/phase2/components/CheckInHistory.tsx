
export interface CheckInHistoryProps {
  [key: string]: unknown;
}

export function CheckInHistory(props: CheckInHistoryProps = {}) {
  return <div data-component="CheckInHistory">{String(props.label ?? "CheckInHistory")}</div>;
}

export default CheckInHistory;
