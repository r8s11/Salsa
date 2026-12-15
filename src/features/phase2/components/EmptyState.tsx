
export interface EmptyStateProps {
  [key: string]: unknown;
}

export function EmptyState(props: EmptyStateProps = {}) {
  return <div data-component="EmptyState">{String(props.label ?? "EmptyState")}</div>;
}

export default EmptyState;
