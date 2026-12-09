import { Clock, Shield, Ban, PauseCircle } from "lucide-react";
import type { ComponentType } from "react";
import type { ActivityAuditLog } from "../../model/auditActivityQuery";
import {
  activityActionLabel,
  activityActorLabel,
  activityTargetLabel,
  categoryOf,
  isSensitiveAction,
  CATEGORY_LABEL,
  formatActivityDate,
} from "../../model/auditActivityQuery";
import AdminSortableHeader from "../common/AdminSortableHeader";
import AdminTableEmpty from "../common/AdminTableEmpty";
import type { SortDir } from "../../model/listState";
import "./AdminActivityTable.css";

interface AdminActivityTableProps {
  entries: ActivityAuditLog[];
  /** When resolving target display names, the page can pass in a lookup map. */
  targetDisplayMap?: Record<string, string>;
  onViewDetail?: (entry: ActivityAuditLog) => void;
  /** Date direction, shared with the toolbar's Newest/Oldest control. */
  sort: { key: "date"; dir: SortDir };
  onSortChange: () => void;
}

const CATEGORY_ICON: Record<string, ComponentType<{ size?: number }>> = {
  events: Clock,
  submissions: Clock,
  users: Shield,
  organizers: Shield,
  venues: Clock,
  taxonomy: Clock,
  settings: Shield,
  security: Ban,
};

const SENSITIVE_ICON = Ban;
const STATUS_ICON = PauseCircle;

export default function AdminActivityTable({
  entries,
  targetDisplayMap = {},
  onViewDetail,
  sort,
  onSortChange,
}: AdminActivityTableProps) {
  if (entries.length === 0) {
    return <AdminTableEmpty title="No activity entries match these filters." />;
  }

  return (
    <>
      <div
        className="admin-activity-table__scroll"
        role="region"
        aria-label="Activity table"
        tabIndex={0}
      >
        <table className="admin-activity-table">
          <caption className="admin-visually-hidden">Activity log</caption>
          <thead>
            <tr>
              <th scope="col">Action</th>
              <th scope="col">Target</th>
              <th scope="col">Actor</th>
              <th scope="col">Category</th>
              <AdminSortableHeader
                label="Date & Time"
                sortKey="date"
                sort={sort}
                onSortChange={onSortChange}
                buttonClassName="admin-activity-table__sort-btn"
              />
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const category = categoryOf(entry);
              const isSensitive = isSensitiveAction(entry.action);
              const Icon = isSensitive ? SENSITIVE_ICON : (CATEGORY_ICON[category] ?? STATUS_ICON);
              const targetName =
                targetDisplayMap[entry.entity_id ?? ""] ?? activityTargetLabel(entry);
              const rowClass = [
                "admin-activity-table__row",
                isSensitive ? "admin-activity-table__row--sensitive" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <tr key={entry.id} className={rowClass}>
                  <td>
                    <a
                      href={`/admin/activity/${entry.id}`}
                      className="admin-activity-table__action-link admin-activity-table__action-label"
                      onClick={(event) => {
                        event.preventDefault();
                        onViewDetail?.(entry);
                      }}
                    >
                      <span className="admin-activity-table__action-icon">
                        <Icon size={16} />
                      </span>
                      <span
                        className={isSensitive ? "admin-activity-table__action--sensitive" : ""}
                      >
                        {activityActionLabel(entry)}
                      </span>
                    </a>
                  </td>
                  <td>
                    <span className="admin-activity-table__target">{targetName}</span>
                    {entry.entity_id && (
                      <span className="admin-activity-table__entity-id">
                        #{(entry.entity_id || "").slice(0, 8)}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="admin-activity-table__actor">{activityActorLabel(entry)}</span>
                  </td>
                  <td>
                    <span className={`admin-chip admin-chip--${CATEGORY_LABEL[category]}`}>
                      {CATEGORY_LABEL[category]}
                    </span>
                  </td>
                  <td>
                    <span className="admin-activity-table__date">
                      {formatActivityDate(entry.created_at)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile card stack — same pattern as AdminEventsTable cards */}
      <ul className="admin-activity-cards">
        {entries.map((entry) => {
          const category = categoryOf(entry);
          const isSensitive = isSensitiveAction(entry.action);
          const Icon = isSensitive ? SENSITIVE_ICON : (CATEGORY_ICON[category] ?? STATUS_ICON);
          const targetName = targetDisplayMap[entry.entity_id ?? ""] ?? activityTargetLabel(entry);

          return (
            <li
              key={entry.id}
              className={
                isSensitive
                  ? "admin-card admin-activity-cards__item admin-activity-cards__item--sensitive"
                  : "admin-card admin-activity-cards__item"
              }
            >
              <header className="admin-activity-cards__head">
                <a
                  href={`/admin/activity/${entry.id}`}
                  className="admin-activity-table__action-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onViewDetail?.(entry);
                  }}
                >
                  <span className="admin-activity-table__action-icon">
                    <Icon size={16} />
                  </span>
                  <span className={isSensitive ? "admin-activity-table__action--sensitive" : ""}>
                    {activityActionLabel(entry)}
                  </span>
                </a>
                <span className={`admin-chip admin-chip--${CATEGORY_LABEL[category]}`}>
                  {CATEGORY_LABEL[category]}
                </span>
              </header>
              <div className="admin-activity-cards__row">
                <span className="admin-activity-cards__label">Target</span>
                <span className="admin-activity-table__target">{targetName}</span>
              </div>
              <div className="admin-activity-cards__row">
                <span className="admin-activity-cards__label">Actor</span>
                <span className="admin-activity-table__actor">{activityActorLabel(entry)}</span>
              </div>
              {entry.metadata &&
                typeof entry.metadata.reason === "string" &&
                entry.metadata.reason !== "" && (
                  <div className="admin-activity-cards__row">
                    <span className="admin-activity-cards__label">Reason</span>
                    <span>{entry.metadata.reason as string}</span>
                  </div>
                )}
              <div className="admin-activity-cards__row">
                <span className="admin-activity-cards__label">Date</span>
                <span>{formatActivityDate(entry.created_at)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
