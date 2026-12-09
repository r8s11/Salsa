import "./AdminLoadingState.css";

interface AdminLoadingStateProps {
  message?: string;
  className?: string;
}

/** Page-level loading state: a centered status message with aria-busy,
 * used while a page's primary data fetch is in flight. */
export default function AdminLoadingState({
  message = "Loading…",
  className,
}: AdminLoadingStateProps) {
  return (
    <div className={["admin-loading-state", className].filter(Boolean).join(" ")} aria-busy="true">
      <p role="status" className="admin-loading-state__message">
        {message}
      </p>
    </div>
  );
}
