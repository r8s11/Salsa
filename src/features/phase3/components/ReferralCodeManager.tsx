export interface ReferralCodeManagerProps { [key: string]: unknown; }

export function ReferralCodeManager(props: ReferralCodeManagerProps = {}) {
  return <div data-component="ReferralCodeManager">{String((props as {label?:unknown}).label ?? "ReferralCodeManager")}</div>;
}

export default ReferralCodeManager;
