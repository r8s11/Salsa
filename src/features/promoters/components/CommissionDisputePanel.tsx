import { useState, type FormEvent } from "react";

export interface DisputeMetadata {
  label: string;
  value: string;
}

export interface ExistingDispute {
  id: string;
  status: string;
  reason?: string;
  openedAt?: string;
  updatedAt?: string;
  metadata?: DisputeMetadata[];
}

export interface CommissionDisputePanelProps {
  dispute?: ExistingDispute | null;
  /** The parent decides whether a new dispute may be filed. */
  canSubmit?: boolean;
  onSubmit?: (reason: string) => void;
  submitting?: boolean;
  justSubmitted?: boolean;
  error?: string | null;
}

export function CommissionDisputePanel({ dispute, canSubmit = false, onSubmit, submitting = false, justSubmitted = false, error = null }: CommissionDisputePanelProps) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (reason.trim()) onSubmit?.(reason.trim());
  };
  return (
    <section aria-label="Commission dispute">
      <h2>Dispute</h2>
      {justSubmitted && <p role="status">Your dispute was sent for review.</p>}
      {error && <p role="alert">{error}</p>}
      {dispute ? (
        <section aria-label="Your dispute">
          <dl>
            <dt>Status</dt>
            <dd>{dispute.status}</dd>
            {dispute.reason && (<><dt>Reason you gave</dt><dd>{dispute.reason}</dd></>)}
            {dispute.openedAt && (<><dt>Opened</dt><dd>{dispute.openedAt}</dd></>)}
            {dispute.updatedAt && (<><dt>Last update</dt><dd>{dispute.updatedAt}</dd></>)}
            {dispute.metadata?.map((m) => (
              <div key={m.label}>
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
          <p>The team reviews disputes. This page does not decide the outcome.</p>
        </section>
      ) : canSubmit ? (
        <form onSubmit={submit} noValidate aria-label="File a dispute">
          <label htmlFor="dispute-reason">Why is this commission wrong?</label>
          <textarea id="dispute-reason" value={reason} disabled={submitting || justSubmitted} aria-invalid={touched && !reason.trim()} aria-describedby="dispute-help" onChange={(e) => setReason(e.target.value)} />
          <p id="dispute-help">Say what you expected and what the record shows.</p>
          {touched && !reason.trim() && <p role="alert">Please explain the problem before sending.</p>}
          <button type="submit" disabled={submitting || justSubmitted}>
            {submitting ? "Sending…" : "Send dispute"}
          </button>
        </form>
      ) : (
        <p>No dispute has been filed for this record.</p>
      )}
    </section>
  );
}
export default CommissionDisputePanel;
