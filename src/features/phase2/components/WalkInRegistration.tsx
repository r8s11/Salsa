
export interface WalkInRegistrationProps {
  [key: string]: unknown;
}

export function WalkInRegistration(props: WalkInRegistrationProps = {}) {
  return <div data-component="WalkInRegistration">{String(props.label ?? "WalkInRegistration")}</div>;
}

export default WalkInRegistration;
