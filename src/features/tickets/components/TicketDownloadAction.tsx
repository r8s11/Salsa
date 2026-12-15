export interface TicketDownloadActionProps {
  /** The parent's authorized retrieval, returning a URL or starting a download. */
  onDownload: () => void | Promise<void>;
  state?: "ready" | "loading" | "success" | "failed";
  /** A URL the parent already authorized; opened as-is, never built here. */
  href?: string;
  label?: string;
  disabled?: boolean;
  errorMessage?: string | null;
}

export function TicketDownloadAction({
  onDownload,
  state = "ready",
  href,
  label = "Download ticket",
  disabled = false,
  errorMessage = null,
}: TicketDownloadActionProps) {
  const busy = state === "loading";
  if (href) {
    return (
      <a href={href} aria-label={label} download>
        {label}
      </a>
    );
  }
  return (
    <div>
      <button
        type="button"
        disabled={disabled || busy}
        aria-busy={busy}
        onClick={() => {
          if (busy) return;
          void onDownload();
        }}
      >
        {busy ? "Preparing your ticket…" : state === "failed" ? "Try the download again" : label}
      </button>
      <p role="status">{state === "success" ? "Your ticket is downloading." : ""}</p>
      {state === "failed" && (
        <p role="alert">{errorMessage ?? "The ticket did not download. Please try again."}</p>
      )}
    </div>
  );
}
export default TicketDownloadAction;
