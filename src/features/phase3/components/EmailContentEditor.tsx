export interface EmailContentEditorProps { [key: string]: unknown; }

export function EmailContentEditor(props: EmailContentEditorProps = {}) {
  return <div data-component="EmailContentEditor">{String((props as {label?:unknown}).label ?? "EmailContentEditor")}</div>;
}

export default EmailContentEditor;
