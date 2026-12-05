import { useEffect, useId, useRef, useState } from "react";
import Button from "../../../components/ui/Button";
import { InquirySelectionRefusedError } from "../api/inquiryRepo";
import type { InquiryAssignmentRecord, InquiryThread } from "../api/inquiryApi";
import { formatMoment, isTerminal } from "../model";
import { InquiryDelegationDialog } from "./InquiryDelegationDialog";
import "./inquiries.css";

type Props = {
  thread: InquiryThread;
  onAssign: (username: string) => Promise<unknown>;
  onRevoke: () => Promise<unknown>;
};

const at = (handle: string | null) => (handle ? `@${handle}` : "a former member");

function historyLine(entry: InquiryAssignmentRecord): string {
  const start = `${at(entry.delegate)} assigned by ${at(entry.assigned_by)} on ${formatMoment(entry.assigned_at)}`;
  if (!entry.ended_at) return `${start}. Current.`;
  const when = formatMoment(entry.ended_at);
  if (entry.ended_reason === "replaced") return `${start}. Replaced by ${at(entry.ended_by)} on ${when}.`;
  if (entry.ended_reason === "revoked") return `${start}. Revoked by ${at(entry.ended_by)} on ${when}.`;
  return `${start}. Ended on ${when} when the listing’s access changed.`;
}

/** Owner only: who handles this conversation, the controls to change it, and every past grant. */
export function InquiryHandledBy({ thread, onAssign, onRevoke }: Props) {
  const headingId = useId();
  const [dialog, setDialog] = useState<"assign" | "revoke" | null>(null);
  const [pending, setPending] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ kind: "status" | "error"; text: string } | null>(null);
  const outcomeRef = useRef<HTMLParagraphElement>(null);
  // The dialog returns focus to its opener, which may now be disabled; land on the result instead.
  useEffect(() => {
    if (!outcome) return;
    // After the dialog's own focus return, which some engines run a frame later.
    const frame = requestAnimationFrame(() => outcomeRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [outcome]);
  const assignee = thread.assignee ?? null;
  const history = thread.assignment_history ?? [];
  const closed = isTerminal(thread.status);

  async function run(action: () => Promise<unknown>, done: string) {
    setPending(true);
    setDialogError(null);
    try {
      await action();
      setOutcome({ kind: "status", text: done });
      setDialog(null);
    } catch (failure) {
      if (failure instanceof InquirySelectionRefusedError) {
        setOutcome({ kind: "error", text: failure.message });
        setDialog(null);
      } else {
        setDialogError(failure instanceof Error ? failure.message : "That didn’t work. Please try again.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="inq-handled" aria-labelledby={headingId}>
      <h2 id={headingId}>Handled by</h2>
      {assignee ? (
        <p>
          <strong>@{assignee.username ?? "a former member"}</strong>{" "}
          <span className="inq-hint">since {formatMoment(assignee.assigned_at)}</span>
        </p>
      ) : (
        <p className="inq-hint">Only you. Nobody else can see this conversation.</p>
      )}
      <div className="inq-actions">
        {!closed && (
          <Button variant={assignee ? "secondary" : "primary"} onClick={() => { setOutcome(null); setDialogError(null); setDialog("assign"); }}>
            {assignee ? "Reassign…" : "Assign…"}
          </Button>
        )}
        {assignee && (
          <Button variant="secondary" onClick={() => { setOutcome(null); setDialogError(null); setDialog("revoke"); }}>
            Revoke…
          </Button>
        )}
      </div>
      {outcome && (
        <p ref={outcomeRef} tabIndex={-1} className={outcome.kind === "error" ? "inq-error" : "inq-success"} role={outcome.kind === "error" ? "alert" : "status"}>
          {outcome.text}
        </p>
      )}
      {history.length > 0 && (
        <>
          <h3 className="inq-handled__history-title">History</h3>
          <ol className="inq-handled__history">
            {history.map((entry) => (
              <li key={`${entry.assigned_at}-${entry.delegate ?? ""}`}>{historyLine(entry)}</li>
            ))}
          </ol>
        </>
      )}
      <InquiryDelegationDialog
        mode={dialog}
        count={1}
        currentDelegate={dialog === "assign" ? assignee?.username ?? null : null}
        pending={pending}
        error={dialogError}
        onAssign={(username) => void run(() => onAssign(username), `Assigned to @${username.replace(/^@/, "")}.`)}
        onRevoke={() => void run(onRevoke, "Access revoked.")}
        onClose={() => setDialog(null)}
      />
    </section>
  );
}
