export interface ConsentStatusBadgeProps { [key: string]: unknown; }

export function ConsentStatusBadge(props: ConsentStatusBadgeProps = {}) {
  return <div data-component="ConsentStatusBadge">{String((props as {label?:unknown}).label ?? "ConsentStatusBadge")}</div>;
}

export default ConsentStatusBadge;
