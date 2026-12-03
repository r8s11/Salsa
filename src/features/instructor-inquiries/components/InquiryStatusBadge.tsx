import { statusLabel } from "../model";

/** The status in words; color only repeats what the text says. */
export function InquiryStatusBadge({ status }: { status: string }) {
  return <span className={`inq-status inq-status--${status}`}>{statusLabel(status)}</span>;
}
