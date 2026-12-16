import type { KeyboardEventHandler, MouseEventHandler, ReactNode, Ref } from "react";
import "./EntityClaimDialog.css";

/**
 * The overlay, modal panel and header shared by the claim and report dialogs.
 * The dialog hook supplies the dismissal handlers; the panel is the focus trap's
 * root, so it takes the ref.
 */
export function EntityClaimDialogShell({ titleId, title, subtitle, dialogRef, onKeyDown, onBackdropClick, onDialogClick, children }: {
  titleId: string;
  title: ReactNode;
  subtitle: ReactNode;
  dialogRef?: Ref<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  onBackdropClick?: MouseEventHandler<HTMLDivElement>;
  onDialogClick?: MouseEventHandler<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div className="entity-claim-dialog__overlay" onClick={onBackdropClick}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="entity-claim-dialog" onKeyDown={onKeyDown} onClick={onDialogClick}>
        <header className="entity-claim-dialog__header">
          <h2 id={titleId}>{title}</h2>
          <p className="entity-claim-dialog__subtitle">{subtitle}</p>
        </header>
        {children}
      </div>
    </div>
  );
}
