import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchEntityDirectory } from "../../entities/api/entitiesRepo";
import WorkspaceField from "../components/WorkspaceField";
import WorkspaceFrame from "../components/WorkspaceFrame";
import WorkspaceMutationStatus from "../components/WorkspaceMutationStatus";
import WorkspaceQueryState from "../components/WorkspaceQueryState";
import WorkspaceStatus from "../components/WorkspaceStatus";
import { joinParts } from "../../../shared/utils/joinParts";
import { errorMessage } from "../hooks/useEntityWorkspace";
import { fetchDjResidencies, reviewDjResidency, saveDjResidencies } from "../api/workspacesRepo";
import { publicEntityPath, type EntityWorkspace, type ResidencyInput, type WorkspaceResidency } from "../model";

const MAX_RESIDENCIES = 10;

type Draft = ResidencyInput & { venue_name: string; venue_slug: string; venue_city: string | null; verified: boolean };

const toDraft = (row: WorkspaceResidency): Draft => ({
  id: row.id, venue_id: row.venue_id, status: row.status, schedule_note: row.schedule_note,
  venue_name: row.venue_name, venue_slug: row.venue_slug, venue_city: row.venue_city, verified: row.verified,
});

const sameRow = (a: Draft, b: Draft) => a.id === b.id && a.venue_id === b.venue_id && a.status === b.status && (a.schedule_note ?? "") === (b.schedule_note ?? "");

export default function DjResidenciesPage() {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind="dj" id={id} section="Residencies">
      {(workspace) => <ResidenciesBody workspace={workspace} />}
    </WorkspaceFrame>
  );
}

function ResidenciesBody({ workspace }: { workspace: EntityWorkspace }) {
  const djId = workspace.entity.id;
  const isAdmin = workspace.role === "admin";
  const queryClient = useQueryClient();
  const key = ["dj-residencies", djId];
  const saved = useQuery({ queryKey: key, queryFn: () => fetchDjResidencies(djId) });
  // Unedited, the list is the saved rows; the first change copies them into a draft.
  const [edited, setEdited] = useState<Draft[] | null>(null);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const baseline = (saved.data ?? []).map(toDraft);
  const drafts = edited ?? baseline;
  const setDrafts = (next: (current: Draft[]) => Draft[]) => setEdited(next(drafts));

  const venues = useQuery({
    queryKey: ["residency-venue-search", submitted],
    queryFn: () => fetchEntityDirectory({ kind: "venue", query: submitted, limit: 10 }),
    enabled: submitted.length >= 2,
  });

  const save = useMutation({
    mutationFn: () => saveDjResidencies(djId, drafts.map(({ id: rowId, venue_id, status: rowStatus, schedule_note }) => ({
      ...(rowId ? { id: rowId } : {}), venue_id, status: rowStatus, schedule_note: schedule_note?.trim() || null,
    }))),
    onSuccess: (rows) => {
      queryClient.setQueryData(key, rows);
      setEdited(null);
      setStatus("Residencies saved. They show on your public profile now.");
    },
    onError: (error) => setStatus(errorMessage(error)),
  });

  const review = useMutation({
    mutationFn: ({ rowId, verified }: { rowId: string; verified: boolean }) => reviewDjResidency(rowId, verified, notes[rowId]?.trim() || null),
    onSuccess: async (_data, { verified }) => {
      await queryClient.invalidateQueries({ queryKey: key });
      setEdited(null);
      setStatus(verified ? "Residency marked verified." : "Verification removed.");
    },
    onError: (error) => setStatus(errorMessage(error)),
  });

  // Admin review buttons show only while nothing is edited, so a refetch never discards a draft.
  const dirty = drafts.length !== baseline.length || drafts.some((draft, index) => !sameRow(draft, baseline[index]));

  const update = (index: number, patch: Partial<Draft>) => {
    setDrafts((current) => current.map((draft, at) => (at === index ? { ...draft, ...patch } : draft)));
    setStatus("");
  };

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(query.trim());
  };

  if (saved.isPending || saved.isError) return <WorkspaceQueryState pending={saved.isPending} error={saved.error} pendingLabel="Loading residencies…" />;

  return (
    <div className="ws-body ws-body--measure ws-residencies">
      <p className="ws-note">
        List venues where you play regularly. Each one links to the venue&rsquo;s profile and shows as reported by you
        until a Salsa Segura administrator verifies it. Changing a verified residency sends it back to reported.
      </p>

      {drafts.length === 0 ? (
        <p className="ws-note">No residencies yet. Find a venue below to add one.</p>
      ) : (
        <ul className="ws-list">
          {drafts.map((draft, index) => (
            <li key={draft.id ?? draft.venue_id} className="ws-row ws-residency">
              <span className="ws-row__mark" aria-hidden="true">{index + 1}</span>
              <div className="ws-row__body">
                <p className="ws-row__title">
                  <a href={publicEntityPath("venue", draft.venue_slug)} target="_blank" rel="noopener noreferrer">{draft.venue_name}</a>
                </p>
                <p className="ws-row__meta">
                  {joinParts([draft.venue_city?.replace(/-/g, " "), draft.verified ? "Verified by Salsa Segura" : "Reported by you"])}
                </p>
                <div className="ws-residency__fields">
                  <WorkspaceField label="Status">
                    {(control) => (
                      <select {...control} className="admin-select" value={draft.status} onChange={(event) => update(index, { status: event.target.value as Draft["status"] })}>
                        <option value="ongoing">Ongoing</option>
                        <option value="former">Former</option>
                      </select>
                    )}
                  </WorkspaceField>
                  <WorkspaceField label="When" hint="Optional, like “Thursdays” or “First Friday”.">
                    {(control) => (
                      <input {...control} className="admin-input" maxLength={80} value={draft.schedule_note ?? ""} onChange={(event) => update(index, { schedule_note: event.target.value })} />
                    )}
                  </WorkspaceField>
                </div>
                {isAdmin && draft.id && !dirty && (
                  <div className="ws-residency__review">
                    {draft.verified ? (
                      <button type="button" className="desk__action" disabled={review.isPending} onClick={() => review.mutate({ rowId: draft.id!, verified: false })}>
                        Remove verification
                      </button>
                    ) : (
                      <>
                        <WorkspaceField label="How you verified it" hint="Required. Kept in the audit log, not shown publicly.">
                          {(control) => (
                            <input {...control} className="admin-input" maxLength={500} value={notes[draft.id!] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [draft.id!]: event.target.value }))} />
                          )}
                        </WorkspaceField>
                        <button type="button" className="desk__action" disabled={review.isPending || !(notes[draft.id!] ?? "").trim()} onClick={() => review.mutate({ rowId: draft.id!, verified: true })}>
                          Mark verified
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="ws-row__actions">
                <button type="button" className="desk__action" aria-label={`Remove ${draft.venue_name}`} onClick={() => { setDrafts((current) => current.filter((_, at) => at !== index)); setStatus(`${draft.venue_name} removed. Save to publish.`); }}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="ws-top7__search" role="search" onSubmit={search}>
        <WorkspaceField label="Find a venue" hint="Venues already listed on Salsa Segura. Ask us to add a missing one from Requests.">
          {(control) => <input {...control} className="admin-input" type="search" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} />}
        </WorkspaceField>
        <button type="submit" className="desk__action" disabled={query.trim().length < 2}>Search</button>
      </form>

      {submitted.length >= 2 && (
        <div className="ws-top7__results" aria-live="polite">
          {venues.isPending ? (
            <p className="ws-note">Searching…</p>
          ) : venues.isError ? (
            <WorkspaceStatus error>{errorMessage(venues.error)}</WorkspaceStatus>
          ) : (venues.data ?? []).length === 0 ? (
            <p className="ws-note">No listed venues match “{submitted}”.</p>
          ) : (
            <ul>
              {(venues.data ?? []).map((venue) => {
                const already = drafts.some((draft) => draft.venue_id === venue.id);
                const full = drafts.length >= MAX_RESIDENCIES;
                return (
                  <li key={venue.id}>
                    <span className="ws-top7__pick">
                      <strong>{venue.name}</strong>
                      <span>{venue.city?.replace(/-/g, " ") ?? "Venue"}</span>
                    </span>
                    <button
                      type="button"
                      className="desk__action"
                      disabled={already || full}
                      onClick={() => {
                        setDrafts((current) => [...current, { venue_id: venue.id, venue_name: venue.name, venue_slug: venue.slug, venue_city: venue.city, status: "ongoing", schedule_note: null, verified: false }]);
                        setStatus(`${venue.name} added. Save to publish.`);
                      }}
                    >
                      {already ? "Listed" : full ? "10 residencies max" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className="ws-form__actions">
        <button type="button" className="desk__action desk__action--primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Saving…" : "Save residencies"}
        </button>
        <button type="button" className="desk__action" disabled={!dirty || save.isPending} onClick={() => { setEdited(null); setStatus("Changes discarded."); }}>
          Cancel
        </button>
      </div>
      <WorkspaceMutationStatus message={status} error={save.isError || review.isError} />
    </div>
  );
}
