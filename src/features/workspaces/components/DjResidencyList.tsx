import type { UseMutationResult } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";
import { publicEntityPath, type ResidencyInput } from "../model";
import { joinParts } from "../../../shared/utils/joinParts";
import WorkspaceField from "./WorkspaceField";

export type Draft = ResidencyInput & {
  venue_name: string;
  venue_slug: string;
  venue_city: string | null;
  verified: boolean;
};

export interface DjResidencyListProps {
  drafts: Draft[];
  update: (index: number, patch: Partial<Draft>) => void;
  isAdmin: boolean;
  dirty: boolean;
  review: UseMutationResult<void, Error, { rowId: string; verified: boolean }, unknown>;
  notes: Record<string, string>;
  setNotes: Dispatch<SetStateAction<Record<string, string>>>;
  setDrafts: (next: (current: Draft[]) => Draft[]) => void;
  setStatus: Dispatch<SetStateAction<string>>;
}

export function DjResidencyList({
  drafts,
  update,
  isAdmin,
  dirty,
  review,
  notes,
  setNotes,
  setDrafts,
  setStatus,
}: DjResidencyListProps) {
  return (
    <ul className="ws-list">
      {drafts.map((draft, index) => (
        <li key={draft.id ?? draft.venue_id} className="ws-row ws-residency">
          <span className="ws-row__mark" aria-hidden="true">
            {index + 1}
          </span>
          <div className="ws-row__body">
            <p className="ws-row__title">
              <a
                href={publicEntityPath("venue", draft.venue_slug)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {draft.venue_name}
              </a>
            </p>
            <p className="ws-row__meta">
              {joinParts([
                draft.venue_city?.replace(/-/g, " "),
                draft.verified ? "Verified by Salsa Segura" : "Reported by you",
              ])}
            </p>
            <div className="ws-residency__fields">
              <WorkspaceField label="Status">
                {(control) => (
                  <select
                    {...control}
                    className="admin-select"
                    value={draft.status}
                    onChange={(event) =>
                      update(index, { status: event.target.value as Draft["status"] })
                    }
                  >
                    <option value="ongoing">Ongoing</option>
                    <option value="former">Former</option>
                  </select>
                )}
              </WorkspaceField>
              <WorkspaceField label="When" hint="Optional, like “Thursdays” or “First Friday”.">
                {(control) => (
                  <input
                    {...control}
                    className="admin-input"
                    maxLength={80}
                    value={draft.schedule_note ?? ""}
                    onChange={(event) => update(index, { schedule_note: event.target.value })}
                  />
                )}
              </WorkspaceField>
            </div>
            {isAdmin && draft.id && !dirty && (
              <div className="ws-residency__review">
                {draft.verified ? (
                  <button
                    type="button"
                    className="desk__action"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ rowId: draft.id!, verified: false })}
                  >
                    Remove verification
                  </button>
                ) : (
                  <>
                    <WorkspaceField
                      label="How you verified it"
                      hint="Required. Kept in the audit log, not shown publicly."
                    >
                      {(control) => (
                        <input
                          {...control}
                          className="admin-input"
                          maxLength={500}
                          value={notes[draft.id!] ?? ""}
                          onChange={(event) =>
                            setNotes((current) => ({ ...current, [draft.id!]: event.target.value }))
                          }
                        />
                      )}
                    </WorkspaceField>
                    <button
                      type="button"
                      className="desk__action"
                      disabled={review.isPending || !(notes[draft.id!] ?? "").trim()}
                      onClick={() => review.mutate({ rowId: draft.id!, verified: true })}
                    >
                      Mark verified
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="ws-row__actions">
            <button
              type="button"
              className="desk__action"
              aria-label={`Remove ${draft.venue_name}`}
              onClick={() => {
                setDrafts((current) => current.filter((_, at) => at !== index));
                setStatus(`${draft.venue_name} removed. Save to publish.`);
              }}
            >
              Remove
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
