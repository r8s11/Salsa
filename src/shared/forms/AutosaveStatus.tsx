import type { AutosaveState } from "../hooks/useAutosave";
import "./AutosaveStatus.css";

const COPY: Record<AutosaveState, string> = {
  idle: "",
  pending: "Unsaved changes",
  saving: "Saving…",
  saved: "Draft saved",
  error: "Couldn't save your draft",
};

/**
 * Visible draft-saving state, tied to the autosave hook (521).
 *
 * The status is announced through a polite live region, so a screen-reader
 * user hears when a save starts and finishes without losing focus. "Draft
 * saved" is only shown once the save promise resolved (the hook sets `saved`
 * after server confirmation), never while a request is still in flight.
 *
 * Rendered as one line of text (not a spinner alone), so the state is
 * readable with color turned off.
 */
export default function AutosaveStatus({
  status,
  error = null,
  className,
}: {
  status: AutosaveState;
  error?: string | null;
  className?: string;
}) {
  const message = status === "error" && error ? `${COPY.error}: ${error}` : COPY[status];
  return (
    <p
      className={`autosave-status autosave-status--${status}${className ? ` ${className}` : ""}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-status={status}
    >
      {message}
    </p>
  );
}
