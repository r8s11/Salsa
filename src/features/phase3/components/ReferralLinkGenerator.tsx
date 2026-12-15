export interface ReferralLinkGeneratorProps { [key: string]: unknown; }

export function ReferralLinkGenerator(props: ReferralLinkGeneratorProps = {}) {
  return <div data-component="ReferralLinkGenerator">{String((props as {label?:unknown}).label ?? "ReferralLinkGenerator")}</div>;
}

export default ReferralLinkGenerator;
