import type { Dispatch, RefObject, SetStateAction } from "react";
import AdminEntitySelect from "../components/AdminEntitySelect";
import type { AccessibleDialogHandles } from "../../../../shared/a11y/useAccessibleDialog";
// The dialog shell classes are defined beside AdminConfirmDialog; import them here so this
// dialog does not depend on another page happening to render that component.
import "../../components/common/AdminConfirmDialog.css";
import { statusText, type AdminEntityRow } from "../model";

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
  const duplicate = candidates.find((candidate) => candidate.id === mergeId);
  const eligible = candidates.filter((candidate) => candidate.id !== current.id && candidate.status !== "archived");
  // The picker can lose its options after a merge id was chosen: never let Confirm outlive its input.
  const mergeable = Boolean(mergeId) && eligible.some((candidate) => candidate.id === mergeId);
  return (
    <div className="admin-confirm-dialog__overlay" onClick={mergeDialog.onBackdropClick}>
      <section ref={mergeDialogRef} className="admin-confirm-dialog admin-card" role="dialog" aria-modal="true" aria-labelledby="entity-merge-title" aria-describedby="entity-merge-help" onKeyDown={mergeDialog.onKeyDown} onClick={mergeDialog.onDialogClick}>
        <h2 id="entity-merge-title">Merge duplicate {labels.plural.toLowerCase()}?</h2>
        <p id="entity-merge-help">Choose the duplicate to archive and transfer its eligible event links to “{current.name}”. This does not transfer organizer memberships.</p>
        <div className="admin-field admin-entity-merge__field">
          <label htmlFor="entity-merge-target">Duplicate {labels.singular.toLowerCase()}</label>
          <AdminEntitySelect id="entity-merge-target" value={mergeId} onChange={(event) => setMergeId(event.target.value)} disabled={eligible.length === 0} aria-describedby={["entity-merge-help", eligible.length > 0 && "entity-merge-preview", actions.error && "entity-merge-error"].filter(Boolean).join(" ")} aria-invalid={actions.error ? true : undefined}>
            <option value="">Choose a record</option>
            {eligible.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.city ? ` — ${candidate.city}` : ""}</option>)}
          </AdminEntitySelect>
          {eligible.length > 0 && <p id="entity-merge-preview" className="admin-entity-merge__preview">
            {duplicate ? (
              <>
                <span className="admin-entity-merge__preview-name">{duplicate.name}</span>
                <span>{[duplicate.city, statusText(duplicate.status)].filter(Boolean).join(" ")}</span>
                <span>{duplicate.linked_events.length} linked {duplicate.linked_events.length === 1 ? "event" : "events"} · team stays</span>
              </>
            ) : (
              <span className="admin-entity-page__quiet">Choose a record to see what it carries.</span>
            )}
          </p>}
          {eligible.length === 0 && <p className="admin-entity-merge__empty">No other {labels.plural.toLowerCase()} to merge. Archived records are not offered.</p>}
          {actions.error && <p id="entity-merge-error" className="admin-field__error" role="alert">{actions.error}</p>}
        </div>
        <div className="admin-confirm-dialog__actions">
          <button ref={mergeCancelRef} type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={actions.isMerging}>Cancel</button>
          <button type="button" className="admin-btn admin-btn--danger" onClick={confirmAction} disabled={!mergeable || actions.isMerging}>{actions.isMerging ? "Merging…" : "Confirm merge"}</button>
        </div>
      </section>
    </div>
  );
}
