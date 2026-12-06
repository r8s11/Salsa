import type { Dispatch, SetStateAction } from "react";
import { Link } from "react-router-dom";
import type { ComposerIntent, ComposerSaved } from "../../model/eventComposerDraft";

/** Save status, preview, draft/publish and cancel for the composer. */
export default function ComposerSaveBar({
  busy,
  saved,
  saveMessage,
  recoveryKey,
  requestCancel,
  locked,
  setPreviewOpen,
  persist,
}: {
  busy: boolean;
  saved: ComposerSaved | null;
  saveMessage: string;
  recoveryKey: string | null;
  requestCancel: () => void;
  locked: boolean;
  setPreviewOpen: Dispatch<SetStateAction<boolean>>;
  persist: (intent: ComposerIntent) => Promise<void>;
}) {
  return (
        <div
          className={`admin-form__actions${saved?.status === "approved" ? " admin-form__actions--published" : ""}`}
        >
          <div className="composer-save-status" role="status" aria-live="polite">
            <strong>
              {busy ? "Saving…" : saved?.status === "approved" ? "Published" : "Draft"}
            </strong>
            <span>
              {saveMessage ||
                (recoveryKey
                  ? "Changes save automatically on this device."
                  : "Save to keep your event.")}
            </span>
            {saved?.status === "approved" && (
              <Link
                className="composer-public-link"
                to={saved.publicUrl ?? `/events/${saved.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View public event
              </Link>
            )}
            <button
              type="button"
              className="admin-btn admin-btn--ghost composer-exit"
              onClick={requestCancel}
              disabled={locked}
            >
              Cancel
            </button>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => setPreviewOpen(true)}
            disabled={locked}
          >
            Preview event
          </button>
          <button
            type="submit"
            className={`admin-btn admin-btn--${saved?.status === "approved" ? "primary" : "secondary"}`}
            disabled={locked}
          >
            {busy ? "Saving…" : saved?.status === "approved" ? "Save changes" : "Save draft"}
          </button>
          {saved?.status !== "approved" && (
            <button
              type="button"
              className="admin-btn admin-btn--primary"
              disabled={locked}
              onClick={() => void persist("publish")}
            >
              Publish event
            </button>
          )}
        </div>
  );
}
