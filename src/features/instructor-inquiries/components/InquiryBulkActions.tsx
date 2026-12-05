import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { InquirySelectionRefusedError, type AssignResult } from "../api/inquiryRepo";
import type { useInquiryPages } from "../hooks/useInquiryPages";
import { formatMoment, levelLabel, serviceLabel, type InquirySummary } from "../model";
import { InquiryDelegationDialog } from "./InquiryDelegationDialog";
import { InquiryStatusBadge } from "./InquiryStatusBadge";
import "./inquiries.css";

type Props = {
  pages: ReturnType<typeof useInquiryPages>;
  hrefFor: (inquiry: InquirySummary) => string;
  empty: string;
  onAssign: (ids: string[], username: string) => Promise<AssignResult>;
  onRevoke: (ids: string[]) => Promise<number>;
};

type Outcome = { kind: "status" | "error"; text: string };

const conversations = (count: number) => (count === 1 ? "1 conversation" : `${count} conversations`);

/** The owner's inbox: every loaded row can be selected and handed to one delegate, or taken back. */
export function InquiryBulkActions({ pages, hrefFor, empty, onAssign, onRevoke }: Props) {
  const allId = useId();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<"assign" | "revoke" | null>(null);
  const [pending, setPending] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const outcomeRef = useRef<HTMLParagraphElement>(null);
  // The dialog returns focus to its opener, which may now be disabled; land on the result instead.
  useEffect(() => {
    if (!outcome) return;
    // After the dialog's own focus return, which some engines run a frame later.
    const frame = requestAnimationFrame(() => outcomeRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [outcome]);

  if (pages.isPending) return <p className="inq-hint" role="status">Loading inquiries…</p>;
  if (pages.isError) {
    return (
      <div className="inq-load-error">
        <p className="inq-error" role="alert">{pages.error instanceof Error ? pages.error.message : "We couldn’t load inquiries."}</p>
        <Button variant="secondary" onClick={() => void pages.refetch()}>Try again</Button>
      </div>
    );
  }

  const items = pages.data.pages.flat();
  // Only rows on screen can be acted on; a filter change quietly drops hidden ones.
  const selected = items.filter((item) => picked.has(item.id)).map((item) => item.id);
  const allSelected = items.length > 0 && selected.length === items.length;

  const toggle = (id: string, on: boolean) =>
    setPicked((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const open = (mode: "assign" | "revoke") => {
    setDialogError(null);
    setOutcome(null);
    setDialog(mode);
  };

  async function run(action: () => Promise<string>) {
    setPending(true);
    setDialogError(null);
    try {
      const text = await action();
      setPicked(new Set());
      setOutcome({ kind: "status", text });
      setDialog(null);
    } catch (failure) {
      if (failure instanceof InquirySelectionRefusedError) {
        // Nothing changed on the server, so nothing changes here: the selection stays.
        setOutcome({ kind: "error", text: failure.message });
        setDialog(null);
      } else {
        setDialogError(failure instanceof Error ? failure.message : "That didn’t work. Please try again.");
      }
    } finally {
      setPending(false);
    }
  }

  const assign = (username: string) =>
    void run(async () => {
      const result = await onAssign(selected, username);
      const handle = username.replace(/^@/, "");
      return result.assigned === 0
        ? `@${handle} already handles the selected ${selected.length === 1 ? "conversation" : "conversations"}.`
        : `Assigned ${conversations(result.assigned)} to @${handle}.`;
    });
  const revoke = () =>
    void run(async () => {
      const revoked = await onRevoke(selected);
      return revoked === 0 ? "None of the selected conversations had a delegate. Nothing changed." : `Revoked access to ${conversations(revoked)}.`;
    });

  return (
    <>
      <section className="inq-bulk" aria-label="Selected conversations">
        {items.length > 0 && (
          <label className="inq-check" htmlFor={allId}>
            <input
              id={allId}
              type="checkbox"
              checked={allSelected}
              onChange={(event) => setPicked(event.target.checked ? new Set(items.map((item) => item.id)) : new Set())}
            />
            <span>Select all {conversations(items.length)} shown</span>
          </label>
        )}
        <p className="inq-bulk__count" role="status">{selected.length === 0 ? "None selected" : `${selected.length} selected`}</p>
        <div className="inq-actions">
          <Button disabled={selected.length === 0} onClick={() => open("assign")}>Assign…</Button>
          <Button variant="secondary" disabled={selected.length === 0} onClick={() => open("revoke")}>Revoke…</Button>
        </div>
      </section>
      {outcome && (
        <p ref={outcomeRef} tabIndex={-1} className={outcome.kind === "error" ? "inq-error" : "inq-success"} role={outcome.kind === "error" ? "alert" : "status"}>
          {outcome.text}
        </p>
      )}

      {items.length === 0 ? (
        <p className="inq-hint">{empty}</p>
      ) : (
        <ul className="inq-list">
          {items.map((inquiry) => {
            const facts = [serviceLabel(inquiry.service), inquiry.style?.name, levelLabel(inquiry.level)].filter(Boolean).join(" · ");
            const checkId = `${allId}-${inquiry.id}`;
            return (
              <li key={inquiry.id} className="inq-row inq-row--select">
                <label className="inq-check inq-check--row" htmlFor={checkId}>
                  <input
                    id={checkId}
                    type="checkbox"
                    checked={picked.has(inquiry.id)}
                    onChange={(event) => toggle(inquiry.id, event.target.checked)}
                  />
                  <span className="sr-only">Select conversation from {inquiry.requester_name}</span>
                </label>
                <Link className="inq-row__link" to={hrefFor(inquiry)}>
                  <span className="inq-row__top">
                    <strong>{inquiry.requester_name}</strong>
                    <InquiryStatusBadge status={inquiry.status} />
                  </span>
                  <span>{facts}</span>
                  <span className="inq-hint">
                    {inquiry.assignee?.username ? `Handled by @${inquiry.assignee.username}` : "Unassigned"} · Last activity {formatMoment(inquiry.updated_at)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {pages.hasNextPage && (
        <Button variant="secondary" loading={pages.isFetchingNextPage} loadingLabel="Loading…" onClick={() => void pages.fetchNextPage()}>
          Show older inquiries
        </Button>
      )}

      <InquiryDelegationDialog
        mode={dialog}
        count={selected.length}
        pending={pending}
        error={dialogError}
        onAssign={assign}
        onRevoke={revoke}
        onClose={() => setDialog(null)}
      />
    </>
  );
}
