import type { ReactNode } from "react";

export default function DjModerationRow({
  status,
  statusLabel,
  archived = false,
  children,
  actions,
  busy,
  confirming,
  onConfirmingChange,
  onDelete,
}: {
  status: string;
  statusLabel: string;
  archived?: boolean;
  children: ReactNode;
  actions: ReactNode;
  busy: boolean;
  confirming: boolean;
  onConfirmingChange: (confirming: boolean) => void;
  onDelete: () => void;
}) {
  return (
    <li className={`ws-row ws-inquiry${archived ? " ws-row--paused" : ""}`}>
      <div className="ws-row__body">
        <p className="ws-inquiry__status" data-status={status}>{statusLabel}</p>
        {children}
      </div>
      <div className="ws-row__actions">
        {actions}
        {confirming ? (
          <>
            <button type="button" className="desk__action desk__action--kill" disabled={busy} onClick={onDelete}>Delete for good</button>
            <button type="button" className="desk__action" onClick={() => onConfirmingChange(false)}>Keep</button>
          </>
        ) : (
          <button type="button" className="desk__action" disabled={busy} onClick={() => onConfirmingChange(true)}>Delete</button>
        )}
      </div>
    </li>
  );
}
