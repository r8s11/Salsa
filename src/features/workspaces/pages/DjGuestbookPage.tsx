import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DjModerationRow from "../components/DjModerationRow";
import WorkspaceFrame from "../components/WorkspaceFrame";
import WorkspaceMutationStatus from "../components/WorkspaceMutationStatus";
import WorkspaceQueryState from "../components/WorkspaceQueryState";
import { errorMessage } from "../hooks/useEntityWorkspace";
import { fetchDjGuestbookQueue, moderateDjGuestbook, saveDjGuestbookSettings } from "../api/workspacesRepo";

const STATUS_LABELS = { pending: "Pending", visible: "Visible", hidden: "Hidden" } as const;

export default function DjGuestbookPage() {
  const { id = "" } = useParams();
  return <WorkspaceFrame kind="dj" id={id} section="Guestbook">{() => <GuestbookBody id={id} />}</WorkspaceFrame>;
}

function GuestbookBody({ id }: { id: string }) {
  const client = useQueryClient();
  const key = ["dj-guestbook-queue", id];
  const queue = useQuery({ queryKey: key, queryFn: () => fetchDjGuestbookQueue(id) });
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const refresh = async () => {
    await Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: ["dj-guestbook"] })]);
  };
  const settings = useMutation({
    mutationFn: ({ enabled, approval }: { enabled: boolean; approval: boolean }) => saveDjGuestbookSettings(id, enabled, approval),
    onSuccess: async () => { await refresh(); setMessage("Settings saved."); },
    onError: (error) => setMessage(errorMessage(error)),
  });
  const moderate = useMutation({
    mutationFn: ({ comment, action }: { comment: string; action: "approve" | "hide" | "delete" }) => moderateDjGuestbook(comment, action),
    onSuccess: async () => { setConfirmDelete(null); await refresh(); setMessage("Comment updated."); },
    onError: (error) => setMessage(errorMessage(error)),
  });
  if (queue.isPending || queue.isError) return <WorkspaceQueryState pending={queue.isPending} error={queue.error} pendingLabel="Loading guestbook…" />;
  const { enabled, requires_approval, items } = queue.data;
  const busy = settings.isPending || moderate.isPending;
  return <div className="ws-body ws-body--measure ws-bookings ws-guestbook">
    <section aria-labelledby="ws-guestbook-settings">
      <h2 id="ws-guestbook-settings">Guestbook settings</h2>
      <label className="ws-bookings__toggle"><input type="checkbox" checked={enabled} disabled={busy} onChange={(event) => settings.mutate({ enabled: event.target.checked, approval: requires_approval })} /> Show guestbook on my profile</label>
      <label className="ws-bookings__toggle"><input type="checkbox" checked={requires_approval} disabled={busy} onChange={(event) => settings.mutate({ enabled, approval: event.target.checked })} /> Review comments before they appear</label>
    </section>
    <section aria-labelledby="ws-guestbook-comments">
      <h2 id="ws-guestbook-comments">Comments</h2>
      {items.length === 0 ? <p className="ws-note">No comments yet.</p> : (
        <ul className="ws-list">
          {items.map((item) => (
            <DjModerationRow
              key={item.id}
              status={item.status}
              statusLabel={STATUS_LABELS[item.status]}
              busy={busy}
              confirming={confirmDelete === item.id}
              onConfirmingChange={(confirming) => setConfirmDelete(confirming ? item.id : null)}
              onDelete={() => moderate.mutate({ comment: item.id, action: "delete" })}
              actions={
                <>
                  {item.status !== "visible" && <button type="button" className="desk__action" disabled={busy} onClick={() => moderate.mutate({ comment: item.id, action: "approve" })}>Approve</button>}
                  {item.status !== "hidden" && <button type="button" className="desk__action" disabled={busy} onClick={() => moderate.mutate({ comment: item.id, action: "hide" })}>Hide</button>}
                </>
              }
            >
              <p className="ws-row__title">{item.author_name ?? "A member"}{item.author_username ? ` · @${item.author_username}` : ""}</p>
              <p className="ws-inquiry__message">{item.body}</p>
            </DjModerationRow>
          ))}
        </ul>
      )}
    </section>
    <WorkspaceMutationStatus message={message} error={settings.isError || moderate.isError} />
  </div>;
}
