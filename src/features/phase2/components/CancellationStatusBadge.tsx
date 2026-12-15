
export interface CancellationStatusBadgeProps {
  [key: string]: unknown;
}

export function CancellationStatusBadge(props: CancellationStatusBadgeProps = {}) {
  return <div data-component="CancellationStatusBadge">{String(props.label ?? "CancellationStatusBadge")}</div>;
}

export default CancellationStatusBadge;
