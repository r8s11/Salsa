import { useState } from "react";
import { PromoterProfileCard } from "./PromoterProfileCard";

export interface AssignablePromoter {
  id: string;
  displayName: string;
  avatarUrl?: string;
  relationshipStatus?: string;
}

export interface PromoterAssignmentPanelProps {
  current: AssignablePromoter[];
  eligible: AssignablePromoter[];
  onRemove?: (id: string) => void;
  onSubmit?: (added: string[], removed: string[]) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  canManage?: boolean;
  targetLabel?: string;
}

export function PromoterAssignmentPanel({
  current,
  eligible,
  onRemove,
  onSubmit,
  loading = false,
  error = null,
  onRetry,
  canManage = true,
  targetLabel,
}: PromoterAssignmentPanelProps) {
  const [added, setAdded] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const currentIds = current.map((p) => p.id);
  const toggle = (id: string) => {
    setAdded((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
    setRemoved((r) => r.filter((x) => x !== id));
  };
  if (!canManage) return <p>You do not have permission to manage promoter assignments.</p>;
  if (loading) return <p role="status">Loading assignments…</p>;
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
  const dirty = added.length > 0 || removed.length > 0;
  return (
    <section aria-label={targetLabel ? `Promoters for ${targetLabel}` : "Promoter assignments"}>
      <h2>Assigned promoters</h2>
      {current.length === 0 ? (
        <p>No promoters are assigned yet.</p>
      ) : (
        <ul>
          {current.map((p) => {
            const isRemoved = removed.includes(p.id);
            return (
              <li key={p.id}>
                <PromoterProfileCard displayName={p.displayName} avatarUrl={p.avatarUrl} relationshipStatus={p.relationshipStatus} variant="compact" />
                <button type="button" aria-pressed={isRemoved} onClick={() => {
                  setRemoved((r) => (isRemoved ? r.filter((x) => x !== p.id) : [...r, p.id]));
                  if (onRemove && !isRemoved) onRemove(p.id);
                }}>
                  {isRemoved ? "Undo removal" : "Remove"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <h2>Add promoters</h2>
      {eligible.filter((p) => !currentIds.includes(p.id)).length === 0 ? (
        <p>No other eligible promoters.</p>
      ) : (
        <ul>
          {eligible
            .filter((p) => !currentIds.includes(p.id))
            .map((p) => (
              <li key={p.id}>
                <label>
                  <input type="checkbox" checked={added.includes(p.id)} onChange={() => toggle(p.id)} />
                  {p.displayName}
                  {p.relationshipStatus ? ` (${p.relationshipStatus})` : ""}
                </label>
              </li>
            ))}
        </ul>
      )}
      {dirty && (
        <section aria-label="Proposed changes">
          <p>
            {added.length} to add, {removed.length} to remove
          </p>
          {onSubmit && (
            <button type="button" onClick={() => onSubmit(added, removed)}>
              Save assignments
            </button>
          )}
        </section>
      )}
    </section>
  );
}
export default PromoterAssignmentPanel;
