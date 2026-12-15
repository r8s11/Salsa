import type { Dispatch, RefObject, SetStateAction } from "react";
import AdminEntitySelect from "../components/AdminEntitySelect";
import type { AccessibleDialogHandles } from "../../../../shared/a11y/useAccessibleDialog";
import type { AdminEntityRow } from "../model";

export interface AdminEntityMergeDialogProps {
  mergeDialog: AccessibleDialogHandles;
  mergeDialogRef: RefObject<HTMLDivElement | null>;
  labels: { singular: string; plural: string; };
  current: AdminEntityRow;
  mergeId: string;
  setMergeId: Dispatch<SetStateAction<string>>;
  /** Only what the dialog shows: the merge busy state and its error. */
  actions: { isMerging: boolean; error: string | null };
  candidates: AdminEntityRow[];
  mergeCancelRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  confirmAction: () => void;
}

export function AdminEntityMergeDialog({ mergeDialog, mergeDialogRef, labels, current, mergeId, setMergeId, actions, candidates, mergeCancelRef, onClose, confirmAction }: AdminEntityMergeDialogProps) {
  return (
    <div className="admin-confirm-dialog__overlay" onClick={mergeDialog.onBackdropClick}>
      <section ref={mergeDialogRef} className="admin-confirm-dialog admin-card" role="dialog" aria-modal="true" aria-labelledby="entity-merge-title" onKeyDown={mergeDialog.onKeyDown} onClick={mergeDialog.onDialogClick}>
        <h2 id="entity-merge-title">Merge duplicate {labels.plural.toLowerCase()}?</h2>
        <p id="entity-merge-help">Choose the duplicate to archive and transfer its eligible event links to “{current.name}”. This does not transfer organizer memberships.</p>
        <div className="admin-entity-merge__field">
          <label htmlFor="entity-merge-target">Duplicate {labels.singular.toLowerCase()}</label>
          <AdminEntitySelect id="entity-merge-target" value={mergeId} onChange={(event) => setMergeId(event.target.value)} aria-describedby={actions.error ? "entity-merge-help entity-merge-error" : "entity-merge-help"} aria-invalid={actions.error ? true : undefined}>
            <option value="">Choose a record</option>
            {candidates.filter((candidate) => candidate.id !== current.id && candidate.status !== "archived").map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.city ? ` — ${candidate.city}` : ""}</option>)}
          </AdminEntitySelect>
          {actions.error && <p id="entity-merge-error" className="admin-field__error" role="alert">{actions.error}</p>}
        </div>
        <div className="admin-confirm-dialog__actions">
          <button ref={mergeCancelRef} type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={actions.isMerging}>Cancel</button>
          <button type="button" className="admin-btn admin-btn--danger" onClick={confirmAction} disabled={!mergeId || actions.isMerging}>{actions.isMerging ? "Merging…" : "Confirm merge"}</button>
        </div>
      </section>
    </div>
  );
}
