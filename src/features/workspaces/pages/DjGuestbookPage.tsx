import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import WorkspaceFrame from "../components/WorkspaceFrame";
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
      {items.length === 0 ? <p className="ws-note">No comments yet.</p> : <ul className="ws-list">{items.map((item) => <li key={item.id} className="ws-row ws-inquiry">
        <div className="ws-row__body">
          <p className="ws-inquiry__status" data-status={item.status}>
            {STATUS_LABELS[item.status]}
          </p>
          <p className="ws-row__title">{item.author_name ?? "A member"}{item.author_username ? ` · @${item.author_username}` : ""}</p>
          <p className="ws-inquiry__message">{item.body}</p>
        </div>
        <div className="ws-row__actions">
          {item.status !== "visible" && <button type="button" className="desk__action" disabled={busy} onClick={() => moderate.mutate({ comment: item.id, action: "approve" })}>Approve</button>}
          {item.status !== "hidden" && <button type="button" className="desk__action" disabled={busy} onClick={() => moderate.mutate({ comment: item.id, action: "hide" })}>Hide</button>}
          {confirmDelete === item.id ? <><button type="button" className="desk__action desk__action--kill" disabled={busy} onClick={() => moderate.mutate({ comment: item.id, action: "delete" })}>Delete for good</button><button type="button" className="desk__action" onClick={() => setConfirmDelete(null)}>Keep</button></> : <button type="button" className="desk__action" disabled={busy} onClick={() => setConfirmDelete(item.id)}>Delete</button>}
        </div>
      </li>)}</ul>}
    </section>
    <p className={settings.isError || moderate.isError ? "ws-status ws-status--error" : "ws-status"} role="status">{message}</p>
  </div>;
}
