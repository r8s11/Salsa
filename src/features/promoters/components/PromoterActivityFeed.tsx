export interface ActivityItem {
  id: string;
  type: string;
  timestamp: string;
  description?: string;
  actor?: string;
  eventName?: string;
}

const TYPE_LABELS: Record<string, string> = {
  "invitation.sent": "Invitation sent",
  "invitation.accepted": "Invitation accepted",
  "assignment.created": "Assigned to an event",
  "assignment.removed": "Removed from an event",
  "referral.recorded": "Referral recorded",
  "status.changed": "Status changed",
};

export interface PromoterActivityFeedProps {
  items: ActivityItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
}

function when(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function PromoterActivityFeed({ items, loading = false, error = null, onRetry, hasMore = false, onLoadMore, loadingMore = false }: PromoterActivityFeedProps) {
  if (loading) return <p role="status">Loading activity…</p>;
  if (error) {
    return (
      <div role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  if (items.length === 0) return <p>No promoter activity yet.</p>;
  const ordered = [...items].sort((a, b) => (b.timestamp ?? "").localeCompare(a.timestamp ?? ""));
  return (
    <section aria-label="Promoter activity">
      <ol>
        {ordered.map((item) => {
          const label = TYPE_LABELS[item.type];
          const time = when(item.timestamp);
          return (
            <li key={item.id} data-type={label ? item.type : "unknown"}>
              <p>
                <strong>{label ?? "Activity"}</strong>
                {time && <time dateTime={item.timestamp}> · {time}</time>}
              </p>
              {item.actor && <p>By {item.actor}</p>}
              {item.eventName && <p>{item.eventName}</p>}
              {item.description && <p>{item.description}</p>}
              {!label && <p>This activity type is not recognized yet.</p>}
            </li>
          );
        })}
      </ol>
      {hasMore && (
        <button type="button" onClick={onLoadMore} disabled={loadingMore}>
          {loadingMore ? "Loading more…" : "Load more"}
        </button>
      )}
    </section>
  );
}
export default PromoterActivityFeed;
