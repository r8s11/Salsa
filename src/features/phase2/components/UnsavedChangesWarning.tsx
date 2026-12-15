
export interface UnsavedChangesWarningProps {
  [key: string]: unknown;
}

export function UnsavedChangesWarning(props: UnsavedChangesWarningProps = {}) {
  return <div data-component="UnsavedChangesWarning">{String(props.label ?? "UnsavedChangesWarning")}</div>;
}

export default UnsavedChangesWarning;
