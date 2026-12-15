export interface CommissionPreviewProps { [key: string]: unknown; }

export function CommissionPreview(props: CommissionPreviewProps = {}) {
  return <div data-component="CommissionPreview">{String((props as {label?:unknown}).label ?? "CommissionPreview")}</div>;
}

export default CommissionPreview;
