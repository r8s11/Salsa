
export interface CheckInCounterProps {
  [key: string]: unknown;
}

export function CheckInCounter(props: CheckInCounterProps = {}) {
  return <div data-component="CheckInCounter">{String(props.label ?? "CheckInCounter")}</div>;
}

export default CheckInCounter;
