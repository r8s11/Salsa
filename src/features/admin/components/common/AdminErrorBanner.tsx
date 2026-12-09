interface AdminErrorBannerProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  retryDisabled?: boolean;
  /** Extra button classes, e.g. "admin-btn--sm" inside a dense card. */
  retryClassName?: string;
}

/** Failed-load banner: one sentence naming what failed, plus a retry action. */
export default function AdminErrorBanner({
  message,
  onRetry,
  retryLabel = "Try Again",
  retryDisabled,
  retryClassName,
}: AdminErrorBannerProps) {
  return (
    <div className="admin-banner admin-banner--error" role="alert">
      <p>{message}</p>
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
