
export interface PermissionGateProps {
  [key: string]: unknown;
}

export function PermissionGate(props: PermissionGateProps = {}) {
  return <div data-component="PermissionGate">{String(props.label ?? "PermissionGate")}</div>;
}

export default PermissionGate;
