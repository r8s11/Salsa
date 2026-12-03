import type { ReactNode } from "react";
import Button from "../../../components/ui/Button";
import { isInquiryUnavailable } from "../api/inquiryRepo";
import { useInquiryConversation, type InquiryAdapter } from "../hooks/useInquiryConversation";
import { InquiryThread } from "./InquiryThread";
import "./inquiries.css";

/** One state for a missing thread, someone else's thread and an expired session: it never says which. */
export function InquiryUnavailable({ children }: { children?: ReactNode }) {
  return (
    <section className="inq-unavailable" aria-labelledby="inq-unavailable-title">
      <h1 id="inq-unavailable-title">This conversation isn’t available</h1>
      <p>The link may be wrong, or this conversation may not be open to you.</p>
      {children}
    </section>
  );
}

export function InquiryConversation({ adapter, unavailable }: { adapter: InquiryAdapter; unavailable: ReactNode }) {
  const { thread, reply, status, cancel } = useInquiryConversation(adapter);
  if (thread.isPending) return <p className="inq-hint" role="status">Loading conversation…</p>;
  if (thread.isError) {
    if (isInquiryUnavailable(thread.error)) return <>{unavailable}</>;
    return (
      <div className="inq-load-error">
        <p className="inq-error" role="alert">{thread.error instanceof Error ? thread.error.message : "We couldn’t load this conversation."}</p>
        <Button variant="secondary" onClick={() => void thread.refetch()}>Try again</Button>
      </div>
    );
  }
  return (
    <InquiryThread
      thread={thread.data}
      side={adapter.side}
      onReply={(body, clientKey) => reply.mutateAsync({ body, clientKey })}
      onStatus={adapter.setStatus ? (move) => status.mutateAsync(move) : undefined}
      onCancel={adapter.cancel ? () => cancel.mutateAsync() : undefined}
      busy={status.isPending || cancel.isPending}
    />
  );
}
