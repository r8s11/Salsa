import { useEffect, useId, useRef, useState } from "react";
import Button from "../../../components/ui/Button";
import type { InquiryThread as Thread } from "../api/inquiryApi";
import {
  ACCEPTED_NOTE,
  MOVE_LABELS,
  STATUS_HELP,
  formatMoment,
  isTerminal,
  moveIsFinal,
  providerMoves,
  requesterCanCancel,
  type InquirySide,
  type InquiryStatus,
  type ProviderMove,
  type ProviderRole,
} from "../model";
import { InquiryReplyForm } from "./InquiryReplyForm";
import { InquiryRequestSummary } from "./InquiryRequestSummary";
import { InquiryStatusBadge } from "./InquiryStatusBadge";
import "./inquiries.css";

type Pending = { kind: "move"; move: ProviderMove } | { kind: "cancel" };

const CONFIRM_COPY: Record<ProviderMove | "cancel", string> = {
  accepted: "",
  declined: "Decline this inquiry? The conversation closes for both of you. This cannot be undone.",
  completed: "Mark this inquiry completed? The conversation closes for both of you. This cannot be undone.",
  cancelled: "Cancel this inquiry? The conversation closes for both of you. This cannot be undone.",
  cancel: "Cancel your inquiry? The conversation closes for both of you. This cannot be undone.",
};

type InquiryThreadProps = {
  thread: Thread;
  side: InquirySide;
  /** Provider side: a delegate sees only the moves a delegate may make. */
  providerRole?: ProviderRole;
  onReply: (body: string, clientKey: string) => Promise<unknown>;
  /** Provider status moves; omitted on the student side. */
  onStatus?: (move: ProviderMove) => Promise<unknown>;
  /** Student cancellation; omitted on the provider side. */
  onCancel?: () => Promise<unknown>;
  busy?: boolean;
};

/** One conversation for guest, member and desk alike: the request, the messages, and the moves this side may make. */
export function InquiryThread({ thread, side, providerRole = "instructor", onReply, onStatus, onCancel, busy = false }: InquiryThreadProps) {
  const id = useId();
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useRef<HTMLParagraphElement>(null);
  const closed = isTerminal(thread.status);
  const moves = side === "provider" && onStatus ? providerMoves(thread.status, providerRole) : [];
  const canCancel = side === "requester" && onCancel && requesterCanCancel(thread.status);

  useEffect(() => {
    if (pending) confirm.current?.focus();
  }, [pending]);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      setPending(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That didn’t work. Please try again.");
    }
  }

  const otherSide = side === "provider" ? thread.requester_name : thread.instructor.name;

  return (
    <article className="inq-thread" aria-labelledby={`${id}-title`}>
      <header className="inq-thread__head">
        <h1 id={`${id}-title`}>{side === "provider" ? `Inquiry from ${thread.requester_name}` : `Your inquiry to ${thread.instructor.name}`}</h1>
        <p className="inq-thread__status">
          <InquiryStatusBadge status={thread.status} />
          <span>{STATUS_HELP[thread.status as InquiryStatus] ?? ""}</span>
        </p>
        <p className="inq-hint">Sent {formatMoment(thread.created_at)}. An inquiry is not a reservation.</p>
      </header>

      <section aria-labelledby={`${id}-request`}>
        <h2 id={`${id}-request`}>Request</h2>
        <InquiryRequestSummary thread={thread} side={side} />
      </section>

      <section aria-labelledby={`${id}-messages`}>
        <h2 id={`${id}-messages`}>Messages</h2>
        {thread.messages.length === 0 ? (
          <p className="inq-hint">No messages yet.</p>
        ) : (
          <ol className="inq-messages">
            {thread.messages.map((message) => (
              <li key={message.seq} className={`inq-message${message.mine ? " inq-message--mine" : ""}`}>
                <p className="inq-message__meta">
                  <strong>{message.mine ? "You" : message.author}</strong>
                  <time dateTime={message.created_at}>{formatMoment(message.created_at)}</time>
                </p>
                {message.replied_by && !message.mine && (
                  <p className="inq-message__by">Replied by @{message.replied_by}</p>
                )}
                <p className="inq-message__body">{message.body}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      {closed ? (
        <p className="inq-closed" role="note">This conversation is closed. Nobody can reply or change it.</p>
      ) : (
        <section aria-labelledby={`${id}-reply`}>
          <h2 id={`${id}-reply`}>Reply to {otherSide}</h2>
          <InquiryReplyForm onSend={onReply} />
        </section>
      )}

      {(moves.length > 0 || canCancel) && (
        <section className="inq-moves" aria-labelledby={`${id}-moves`}>
          <h2 id={`${id}-moves`}>{side === "provider" ? "Status" : "Change your mind?"}</h2>
          {pending ? (
            <div className="inq-confirm">
              <p ref={confirm} tabIndex={-1}>{CONFIRM_COPY[pending.kind === "move" ? pending.move : "cancel"]}</p>
              <div className="inq-actions">
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={() => void run(() => (pending.kind === "move" ? onStatus!(pending.move) : onCancel!()))}
                >
                  {pending.kind === "move" ? MOVE_LABELS[pending.move] : "Cancel inquiry"}
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => setPending(null)}>Keep it open</Button>
              </div>
            </div>
          ) : (
            <div className="inq-actions">
              {moves.map((move) =>
                !moveIsFinal(move) ? (
                  <div key={move} className="inq-accept">
                    <Button loading={busy} onClick={() => void run(() => onStatus!(move))} aria-describedby={`${id}-accept-note`}>
                      {MOVE_LABELS[move]}
                    </Button>
                    <span id={`${id}-accept-note`} className="inq-hint">{ACCEPTED_NOTE}</span>
                  </div>
                ) : (
                  <Button key={move} variant="secondary" disabled={busy} onClick={() => setPending({ kind: "move", move })}>
                    {MOVE_LABELS[move]}
                  </Button>
                ),
              )}
              {canCancel && (
                <Button variant="secondary" disabled={busy} onClick={() => setPending({ kind: "cancel" })}>Cancel inquiry</Button>
              )}
            </div>
          )}
          {error && <p className="inq-error" role="alert">{error}</p>}
        </section>
      )}
    </article>
  );
}
