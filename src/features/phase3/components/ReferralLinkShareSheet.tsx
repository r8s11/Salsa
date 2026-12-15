export interface ReferralLinkShareSheetProps { [key: string]: unknown; }

export function ReferralLinkShareSheet(props: ReferralLinkShareSheetProps = {}) {
  return <div data-component="ReferralLinkShareSheet">{String((props as {label?:unknown}).label ?? "ReferralLinkShareSheet")}</div>;
}

export default ReferralLinkShareSheet;
