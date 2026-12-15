
export interface ErrorStateProps {
  [key: string]: unknown;
}

export function ErrorState(props: ErrorStateProps = {}) {
  return <div data-component="ErrorState">{String(props.label ?? "ErrorState")}</div>;
}

export default ErrorState;
