import type { FormEvent } from "react";
import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "../../../components/ui/Button";
import {
  grantEventEditor,
  listEventEditors,
  revokeEventEditor,
  type EventEditor,
} from "../api/eventEditorsRepo";

const editorName = (editor: EventEditor) =>
  editor.display_name ?? (editor.username ? `@${editor.username}` : "Member");

/**
 * Edit grants for an event the signed-in member posted. Kept apart from any
 * lineup credit: an editor changes the event's details and is never shown
 * publicly because of it.
 */
export default function EventEditorsPanel({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient();
  const headingId = useId();
  const inputId = useId();
  const helpId = useId();
  const queryKey = ["event-editors", eventId];
  const editors = useQuery({ queryKey, queryFn: () => listEventEditors(eventId) });
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const grant = useMutation({
    mutationFn: (name: string) => grantEventEditor(eventId, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const revoke = useMutation({
    mutationFn: (editor: EventEditor) => revokeEventEditor(eventId, editor.user_id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const name = username.trim().replace(/^@/, "");
    setStatus(null);
    setError(null);
    if (!name) {
      setError("Enter the member's username.");
      return;
    }
    try {
      await grant.mutateAsync(name);
      setUsername("");
      setStatus(`@${name} can now edit this event.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add that editor.");
    }
  };

  const handleRemove = async (editor: EventEditor) => {
    setStatus(null);
    setError(null);
    try {
      await revoke.mutateAsync(editor);
      setStatus(`${editorName(editor)} can no longer edit this event.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove that editor.");
    }
  };

  const list = editors.data ?? [];
  return (
    <section className="user-edit-page__editors" aria-labelledby={headingId}>
      <div>
        <h2 id={headingId}>Editors</h2>
        <p>
          Editors can change this event's details. Only you can add or remove them, and being an
          editor does not put anyone on the lineup.
        </p>
      </div>

      {editors.isPending ? (
        <p className="user-edit-page__editors-note">Loading editors…</p>
      ) : editors.error ? (
        <p className="user-edit-page__editors-note" role="alert">
          {editors.error.message}
        </p>
      ) : list.length === 0 ? (
        <p className="user-edit-page__editors-note">
          No editors yet. Only you can edit this event.
        </p>
      ) : (
        <ul className="user-edit-page__editors-list">
          {list.map((editor) => (
            <li key={editor.user_id}>
              <span className="user-edit-page__editor-name">
                {editorName(editor)}
                {editor.display_name && editor.username && (
                  <span className="user-edit-page__editor-handle"> @{editor.username}</span>
                )}
              </span>
              <Button
                variant="ghost"
                onClick={() => handleRemove(editor)}
                loading={revoke.isPending && revoke.variables?.user_id === editor.user_id}
                loadingLabel="Removing…"
                disabled={revoke.isPending}
                aria-label={`Remove ${editorName(editor)} as an editor`}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="submit-form user-edit-page__editors-form"
        onSubmit={handleAdd}
        aria-labelledby={headingId}
      >
        <div className="form-group">
          <label htmlFor={inputId}>Add an editor by username</label>
          <div className="user-edit-page__editors-row">
            <input
              id={inputId}
              name="username"
              type="text"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (error) setError(null);
              }}
              aria-describedby={helpId}
              aria-invalid={error ? true : undefined}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              maxLength={25}
            />
            <Button
              type="submit"
              variant="secondary"
              loading={grant.isPending}
              loadingLabel="Adding…"
            >
              Add editor
            </Button>
          </div>
          <p id={helpId} className="user-edit-page__editors-note">
            Ask them for their Salsa Segura username, the name in their profile link.
          </p>
        </div>
      </form>

      {error && (
        <p className="user-edit-page__editors-error" role="alert">
          {error}
        </p>
      )}
      {status && (
        <p className="user-edit-page__success" role="status">
          {status}
        </p>
      )}
    </section>
  );
}
