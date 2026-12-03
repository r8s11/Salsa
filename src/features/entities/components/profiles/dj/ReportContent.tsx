import { useId, useRef, useState, type FormEvent } from "react";
import Button from "../../../../../components/ui/Button";
import { useAccessibleDialog } from "../../../../../shared/a11y/useAccessibleDialog";
import { submitContentReport, type ReportReason } from "../../../api/contentReports";
import "../../../../workspaces/components/public/EntityClaimDialog.css";

export function ReportContent({ kind, id }: { kind: "dj" | "comment"; id: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [reason, setReason] = useState<ReportReason>("spam");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const title = useId();
  const noteId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setSent(false); setError(""); setNote(""); };
  const { onKeyDown, onBackdropClick, onDialogClick } = useAccessibleDialog({ dialogRef: dialog, onDismiss: close, isBusy: busy, isOpen: open });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try { await submitContentReport(kind, id, reason, note); setSent(true); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Couldn’t submit report. Try again."); }
    finally { setBusy(false); }
  }
  return <>
    <button type="button" className="dj-retro__button" onClick={() => setOpen(true)}>Report {kind === "dj" ? "profile" : "comment"}</button>
    {open && <div className="entity-claim-dialog__overlay" onClick={onBackdropClick}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={title} className="entity-claim-dialog" onKeyDown={onKeyDown} onClick={onDialogClick}>
        <header className="entity-claim-dialog__header"><h2 id={title}>Report {kind === "dj" ? "profile" : "comment"}</h2><p className="entity-claim-dialog__subtitle">Our moderation team will review your report.</p></header>
        {sent ? <div className="entity-claim-dialog__success" role="status"><p>Report submitted.</p><Button onClick={close}>Close</Button></div> :
          <form className="entity-claim-dialog__form" onSubmit={submit}>
            <fieldset className="entity-claim-dialog__fieldset" disabled={busy}><legend className="entity-claim-dialog__legend">Reason</legend><div className="entity-claim-dialog__radios">
              {([['spam','Spam'],['harassment','Harassment'],['inappropriate','Inappropriate content'],['other','Other']] as const).map(([value,label]) => <label key={value} className="entity-claim-dialog__radio-label"><input type="radio" name={`reason-${title}`} value={value} checked={reason === value} onChange={() => setReason(value)} /><span>{label}</span></label>)}
            </div></fieldset>
            <div className="entity-claim-dialog__field"><label htmlFor={noteId} className="entity-claim-dialog__label">Details (optional)</label><textarea id={noteId} className="entity-claim-dialog__textarea" value={note} onChange={event => setNote(event.target.value)} maxLength={1000} rows={3} disabled={busy} /></div>
            {error && <p role="alert" className="entity-claim-dialog__error">{error}</p>}
            <div className="entity-claim-dialog__actions"><Button variant="secondary" disabled={busy} onClick={close}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit report"}</Button></div>
          </form>}
      </div>
    </div>}
  </>;
}
