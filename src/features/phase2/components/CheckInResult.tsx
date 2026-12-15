
export interface CheckInResultProps {
  [key: string]: unknown;
}

export function CheckInResult(props: CheckInResultProps = {}) {
  return <div data-component="CheckInResult">{String(props.label ?? "CheckInResult")}</div>;
}

export default CheckInResult;
