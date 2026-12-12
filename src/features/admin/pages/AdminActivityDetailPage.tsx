import { useParams, Link, useNavigate } from "react-router-dom";
import { useAdminActivityDetail } from "../hooks/useAdminActivity";
import {
  activityActionLabel,
  activityActorLabel,
  activityTargetLabel,
  categoryOf,
  isSensitiveAction,
  CATEGORY_LABEL,
  formatActivityDate,
} from "../model/auditActivityQuery";
import AdminLoadingState from "../components/common/AdminLoadingState";
import AdminErrorBanner from "../components/common/AdminErrorBanner";
import "./AdminActivityDetailPage.css";

export default function AdminActivityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { entry, isLoading, error } = useAdminActivityDetail(id ?? null);

  if (isLoading) {
    return <AdminLoadingState message="Loading activity entry…" />;
  }

  if (error) {
    return (
      <AdminErrorBanner
        message="We couldn't load this activity entry."
        onRetry={() => navigate("/admin/activity")}
        retryLabel="Back to Activity"
      />
    );
  }

  if (!entry) {
    return (
      <div className="admin-activity-detail-page">
        <div className="admin-activity-detail-page__empty">
          <h2>Activity entry not found</h2>
          <Link to="/admin/activity" className="admin-btn admin-btn--secondary">
            ← Back to Activity
          </Link>
        </div>
      </div>
    );
  }

  const category = categoryOf(entry);
  const isSensitive = isSensitiveAction(entry.action);
  const metadata = entry.metadata ?? {};
  const targetName = activityTargetLabel(entry);
  const actorLabel = activityActorLabel(entry);
  const actionLabel = activityActionLabel(entry);

  // Helper to safely read string metadata
  const metaString = (key: string): string | undefined => {
    const value = metadata[key];
    return typeof value === "string" ? value : undefined;
  };

  // Resolve related-record link based on entity_type
  let relatedRecordLink: { label: string; href: string } | null = null;
  if (entry.entity_id) {
    switch (entry.entity_type) {
      case "event":
        relatedRecordLink = { label: "View Event", href: `/admin/events?edit=${entry.entity_id}` };
        break;
      case "event_submission":
        relatedRecordLink = {
          label: "View Submission",
          href: `/admin/submissions/${entry.entity_id}`,
        };
        break;
      case "profile":
        relatedRecordLink = { label: "View User", href: `/admin/users/${entry.entity_id}` };
        break;
      case "venue":
        relatedRecordLink = { label: "View Venue", href: `/admin/venues/${entry.entity_id}` };
        break;
      case "school":
        relatedRecordLink = { label: "View School", href: `/admin/schools/${entry.entity_id}` };
        break;
      case "instructor":
        relatedRecordLink = {
          label: "View Instructor",
          href: `/admin/instructors/${entry.entity_id}`,
        };
        break;
      case "dj":
        relatedRecordLink = { label: "View DJ", href: `/admin/djs/${entry.entity_id}` };
        break;
      case "platform_settings":
        relatedRecordLink = { label: "View Settings", href: "/admin/settings" };
        break;
    }
  }

  // Before/after diff — metadata may contain `before` and `after` JSONB objects
  const beforeState = metadata.before as Record<string, unknown> | undefined;
  const afterState = metadata.after as Record<string, unknown> | undefined;
  const hasDiff = beforeState || afterState;

  // Status transition fields
  const hasStatusTransition =
    typeof metadata.from_status === "string" || typeof metadata.to_status === "string";

  // Sensitive-action-specific fields
  const hasRoleChange = entry.action === "user.role_changed";
  const hasModerationReason =
    entry.action === "user.suspended" ||
    entry.action === "user.banned" ||
    entry.action === "user.flagged";

  return (
    <div
      className={`admin-activity-detail-page ${isSensitive ? "admin-activity-detail-page--sensitive" : ""}`}
    >
      <Link to="/admin/activity" className="admin-activity-detail-page__back">
        ← Activity
      </Link>

      <header className="admin-activity-detail-page__header">
        <div className="admin-activity-detail-page__action">
          <span className="admin-activity-detail-page__action-icon">
            {isSensitive && <span className="admin-activity-detail-page__sensitive-dot" />}
          </span>
          <h1 className={isSensitive ? "admin-activity-detail-page__title--sensitive" : ""}>
            {actionLabel}
          </h1>
        </div>
        <p className="admin-activity-detail-page__meta">
          <span>by {actorLabel}</span>
          <span>·</span>
          <span>{formatActivityDate(entry.created_at)}</span>
        </p>
      </header>

      <div className="admin-activity-detail-page__body">
        {/* Target section */}
        <article className="admin-activity-detail-page__card admin-card">
          <h2>Target</h2>
          <div className="admin-activity-detail-page__field">
            <span className="admin-activity-detail-page__label">Record</span>
            <span className="admin-activity-detail-page__target">{targetName}</span>
          </div>
          <div className="admin-activity-detail-page__field">
            <span className="admin-activity-detail-page__label">Category</span>
            <span>
              <span className={`admin-chip admin-chip--${category}`}>
                {CATEGORY_LABEL[category]}
              </span>
            </span>
          </div>
          {entry.entity_id && (
            <div className="admin-activity-detail-page__field">
              <span className="admin-activity-detail-page__label">Entity ID</span>
              <span className="admin-activity-detail-page__entity-id">{entry.entity_id}</span>
            </div>
          )}
        </article>

        {/* Reason / Notes (only when present) */}
        {(metaString("reason") ||
          metaString("internal_note") ||
          metaString("rejection_reason")) && (
          <article className="admin-activity-detail-page__card admin-card">
            <h2>Reason</h2>
            {metaString("reason") && (
              <div className="admin-activity-detail-page__field">
                <span className="admin-activity-detail-page__label">Reason</span>
                <span>{metaString("reason")}</span>
              </div>
            )}
            {metaString("rejection_reason") && (
              <div className="admin-activity-detail-page__field">
                <span className="admin-activity-detail-page__label">Rejection reason</span>
                <span>{metaString("rejection_reason")}</span>
              </div>
            )}
            {metaString("internal_note") && (
              <div className="admin-activity-detail-page__field">
                <span className="admin-activity-detail-page__label">Internal note</span>
                <span>{metaString("internal_note")}</span>
              </div>
            )}
          </article>
        )}

        {/* Role change detail */}
        {hasRoleChange && (
          <article className="admin-activity-detail-page__card admin-card admin-activity-detail-page__card--sensitive">
            <h2>Role Change</h2>
            <div className="admin-activity-detail-page__field">
              <span className="admin-activity-detail-page__label">Previous Role</span>
              <span>{metaString("from_role") || "—"}</span>
            </div>
            <div className="admin-activity-detail-page__field">
              <span className="admin-activity-detail-page__label">New Role</span>
              <span>{metaString("to_role") || "—"}</span>
            </div>
          </article>
        )}

        {/* Status transition detail */}
        {hasStatusTransition && !hasRoleChange && (
          <article className="admin-activity-detail-page__card admin-card">
            <h2>Status Change</h2>
            <div className="admin-activity-detail-page__field">
              <span className="admin-activity-detail-page__label">Before</span>
              <span>{metaString("from_status") || "—"}</span>
            </div>
            <div className="admin-activity-detail-page__field">
              <span className="admin-activity-detail-page__label">After</span>
              <span>{metaString("to_status") || "—"}</span>
            </div>
          </article>
        )}

        {/* Before / After diff */}
        {hasDiff && (
          <article className="admin-activity-detail-page__card admin-card">
            <h2>Before / After</h2>
            <table className="admin-activity-detail-page__diff">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Before</th>
                  <th>After</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(afterState ?? {})
                  .filter(([key]) => {
                    const beforeVal = beforeState?.[key];
                    const afterVal = afterState?.[key];
                    return JSON.stringify(beforeVal) !== JSON.stringify(afterVal);
                  })
                  .map(([key, afterVal]) => {
                    const beforeVal = beforeState?.[key];
                    const beforeStr =
                      beforeVal !== undefined ? String(JSON.stringify(beforeVal)) : "—";
                    const afterStr = String(JSON.stringify(afterVal));
                    return (
                      <tr key={key}>
                        <td>{key}</td>
                        <td>
                          <code>{beforeStr}</code>
                        </td>
                        <td>
                          <code>{afterStr}</code>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </article>
        )}

        {/* Metadata (key/value, not raw JSON dump) */}
        {Object.keys(metadata).length > 0 && !hasDiff && !hasRoleChange && !hasStatusTransition && (
          <article className="admin-activity-detail-page__card admin-card">
            <h2>Metadata</h2>
            <table className="admin-activity-detail-page__metadata">
              <tbody>
                {Object.entries(metadata).map(([key, value]) => (
                  <tr key={key}>
                    <th>{key}</th>
                    <td>{String(JSON.stringify(value))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>
        )}

        {/* Related record link */}
        {relatedRecordLink && (
          <article className="admin-activity-detail-page__card admin-card">
            <h2>Related Record</h2>
            <Link to={relatedRecordLink.href} className="admin-btn admin-btn--secondary">
              {relatedRecordLink.label}
            </Link>
          </article>
        )}
      </div>

      {/* Moderation action links */}
      {hasModerationReason && entry.entity_type === "profile" && entry.entity_id && (
        <article className="admin-activity-detail-page__card admin-card">
          <h2>Moderation History</h2>
          <Link
            to={`/admin/users/${entry.entity_id}?tab=activity`}
            className="admin-btn admin-btn--secondary"
          >
            View Moderation History
          </Link>
        </article>
      )}
    </div>
  );
}
