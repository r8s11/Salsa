
export interface DateTimeDisplayProps {
  [key: string]: unknown;
}

export function DateTimeDisplay(props: DateTimeDisplayProps = {}) {
  return <div data-component="DateTimeDisplay">{String(props.label ?? "DateTimeDisplay")}</div>;
}

export default DateTimeDisplay;
