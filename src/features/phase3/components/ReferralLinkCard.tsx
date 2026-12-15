export interface ReferralLinkCardProps { [key: string]: unknown; }

export function ReferralLinkCard(props: ReferralLinkCardProps = {}) {
  return <div data-component="ReferralLinkCard">{String((props as {label?:unknown}).label ?? "ReferralLinkCard")}</div>;
}

export default ReferralLinkCard;
