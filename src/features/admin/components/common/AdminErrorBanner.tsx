import type { ReactNode } from "react";

interface AdminErrorBannerProps {
  /** Plain text is wrapped in a paragraph; pass nodes when the message needs its own structure. */
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  retryDisabled?: boolean;
  /** Extra button classes, e.g. "admin-btn--sm" inside a dense card. */
  retryClassName?: string;
  /** Anchors the banner for an error message id referenced by aria-describedby. */
  id?: string;
}

/** Failed-load banner: one sentence naming what failed, plus a retry action. */
export default function AdminErrorBanner({
  message,
  onRetry,
  retryLabel = "Try Again",
  retryDisabled,
  retryClassName,
  id,
}: AdminErrorBannerProps) {
  return (
    <div id={id} className="admin-banner admin-banner--error" role="alert">
      {typeof message === "string" ? <p>{message}</p> : message}
      {onRetry && (
        <button
          type="button"
          className={["admin-btn", "admin-btn--secondary", retryClassName]
            .filter(Boolean)
            .join(" ")}
          onClick={onRetry}
          disabled={retryDisabled}
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
