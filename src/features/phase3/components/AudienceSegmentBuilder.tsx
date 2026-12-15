export interface AudienceSegmentBuilderProps { [key: string]: unknown; }

export function AudienceSegmentBuilder(props: AudienceSegmentBuilderProps = {}) {
  return <div data-component="AudienceSegmentBuilder">{String((props as {label?:unknown}).label ?? "AudienceSegmentBuilder")}</div>;
}

export default AudienceSegmentBuilder;
