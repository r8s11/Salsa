export interface ContactProfileDrawerProps { [key: string]: unknown; }

export function ContactProfileDrawer(props: ContactProfileDrawerProps = {}) {
  return <div data-component="ContactProfileDrawer">{String((props as {label?:unknown}).label ?? "ContactProfileDrawer")}</div>;
}

export default ContactProfileDrawer;
