
export interface StaffPermissionControlProps {
  [key: string]: unknown;
}

export function StaffPermissionControl(props: StaffPermissionControlProps = {}) {
  return <div data-component="StaffPermissionControl">{String(props.label ?? "StaffPermissionControl")}</div>;
}

export default StaffPermissionControl;
