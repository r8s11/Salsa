
export interface WaitlistPositionBadgeProps {
  [key: string]: unknown;
}

export function WaitlistPositionBadge(props: WaitlistPositionBadgeProps = {}) {
  return <div data-component="WaitlistPositionBadge">{String(props.label ?? "WaitlistPositionBadge")}</div>;
}

export default WaitlistPositionBadge;
