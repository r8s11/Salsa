export interface ContactTableProps { [key: string]: unknown; }

export function ContactTable(props: ContactTableProps = {}) {
  return <div data-component="ContactTable">{String((props as {label?:unknown}).label ?? "ContactTable")}</div>;
}

export default ContactTable;
