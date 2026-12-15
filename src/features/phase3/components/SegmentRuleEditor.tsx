export interface SegmentRuleEditorProps { [key: string]: unknown; }

export function SegmentRuleEditor(props: SegmentRuleEditorProps = {}) {
  return <div data-component="SegmentRuleEditor">{String((props as {label?:unknown}).label ?? "SegmentRuleEditor")}</div>;
}

export default SegmentRuleEditor;
