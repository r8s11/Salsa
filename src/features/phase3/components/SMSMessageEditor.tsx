export interface SMSMessageEditorProps { [key: string]: unknown; }

export function SMSMessageEditor(props: SMSMessageEditorProps = {}) {
  return <div data-component="SMSMessageEditor">{String((props as {label?:unknown}).label ?? "SMSMessageEditor")}</div>;
}

export default SMSMessageEditor;
