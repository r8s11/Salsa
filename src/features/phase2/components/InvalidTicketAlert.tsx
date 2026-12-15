
export interface InvalidTicketAlertProps {
  [key: string]: unknown;
}

export function InvalidTicketAlert(props: InvalidTicketAlertProps = {}) {
  return <div data-component="InvalidTicketAlert">{String(props.label ?? "InvalidTicketAlert")}</div>;
}

export default InvalidTicketAlert;
