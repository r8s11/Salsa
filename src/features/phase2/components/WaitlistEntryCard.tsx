
export interface WaitlistEntryCardProps {
  [key: string]: unknown;
}

export function WaitlistEntryCard(props: WaitlistEntryCardProps = {}) {
  return <div data-component="WaitlistEntryCard">{String(props.label ?? "WaitlistEntryCard")}</div>;
}

export default WaitlistEntryCard;
