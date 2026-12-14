import { useEffect, type FormEvent, type ReactNode } from "react";
import { errorMessage } from "../../hooks/useEntityWorkspace";
import TeachingPart from "../TeachingPart";
import WorkspaceStatus from "../WorkspaceStatus";

type ProfileGroupFormProps = {
  id: string;
  title: string;
  description?: string;
  dirty: boolean;
  saving: boolean;
  saved: boolean;
  error: unknown;
  /** Called on Save; return false to keep the draft (client-side field errors). */
  onSave: () => void;
  onDirtyChange: (id: string, dirty: boolean) => void;
  children: ReactNode;
};

/** One profile group: its own draft, one Save with the server result, and its state in words. */
export default function ProfileGroupForm({ id, title, description, dirty, saving, saved, error, onSave, onDirtyChange, children }: ProfileGroupFormProps) {
  useEffect(() => {
    onDirtyChange(id, dirty);
  }, [id, dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(id, false), [id, onDirtyChange]);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave();
  }

  return (
    <TeachingPart id={`${id}-title`} title={title} note={description}>
      <form className="ws-form" aria-labelledby={`${id}-title`} noValidate onSubmit={submit}>
        <div className="ws-form__grid">{children}</div>
        <div className="ws-form__actions">
          <button type="submit" className="desk__action desk__action--primary" disabled={saving || !dirty}>
            {saving ? "Saving…" : `Save ${title.toLowerCase()}`}
          </button>
          <WorkspaceStatus>{saving ? "" : dirty ? "Unsaved changes." : saved ? "Saved." : ""}</WorkspaceStatus>
          {error != null && !saving && <WorkspaceStatus error>{errorMessage(error)}</WorkspaceStatus>}
        </div>
      </form>
    </TeachingPart>
  );
}
