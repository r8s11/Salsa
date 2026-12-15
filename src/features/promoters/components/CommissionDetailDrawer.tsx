import { useEffect, useRef, type ReactNode } from "react";

export interface DetailField {
  label: string;
  value: string;
}

export interface CommissionDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  reference?: string;
  promoterName?: string;
  eventName?: string;
  ruleName?: string;
  breakdownLines?: DetailField[];
  statusSlot?: ReactNode;
  dates?: DetailField[];
  notes?: string;
  /** Fields the viewer may not see are never rendered, and the reason is shown once. */
  restricted?: boolean;
  restrictedMessage?: string;
  actions?: { label: string; onClick: () => void; disabled?: boolean }[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  missing?: boolean;
}

export function CommissionDetailDrawer({
  open,
  onClose,
  title = "Commission detail",
  reference,
  promoterName,
  eventName,
  ruleName,
  breakdownLines = [],
  statusSlot,
  dates = [],
  notes,
  restricted = false,
  restrictedMessage,
  actions = [],
  loading = false,
  error = null,
  onRetry,
  missing = false,
}: CommissionDetailDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const body = () => {
    if (loading) return <p role="status">Loading commission record…</p>;
    if (error) {
      return (
        <div role="alert">
          <p>{error}</p>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      );
    }
    if (missing) return <p>This commission record is no longer here.</p>;
    if (restricted) return <p role="status">{restrictedMessage ?? "You do not have access to this commission record."}</p>;
    return (
      <>
        <dl>
          {reference && (<><dt>Reference</dt><dd>{reference}</dd></>)}
          {promoterName && (<><dt>Promoter</dt><dd>{promoterName}</dd></>)}
          {eventName && (<><dt>Event</dt><dd>{eventName}</dd></>)}
          {ruleName && (<><dt>Rule</dt><dd>{ruleName}</dd></>)}
          {dates.map((d) => (<div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>))}
        </dl>
        {statusSlot && <div>{statusSlot}</div>}
        {breakdownLines.length > 0 && (
          <section aria-label="Calculation breakdown">
            <h3>How this was worked out</h3>
            <dl>
              {breakdownLines.map((line) => (
                <div key={line.label}>
                  <dt>{line.label}</dt>
                  <dd>{line.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {notes && (
          <section aria-label="Notes">
            <h3>Notes</h3>
            <p>{notes}</p>
          </section>
        )}
        {actions.length > 0 && (
          <div>
            {actions.map((a) => (
              <button key={a.label} type="button" onClick={a.onClick} disabled={a.disabled}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </>
    );
  };
  return (
    <aside role="dialog" aria-modal="true" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      {body()}
    </aside>
  );
}
export default CommissionDetailDrawer;
