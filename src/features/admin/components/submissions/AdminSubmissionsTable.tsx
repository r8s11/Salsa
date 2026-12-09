import { CalendarDays, Clock, MapPin, User, Mail } from "lucide-react";
import {
  type EventSubmission,
  type SubmissionSort,
  type SubmissionSortKey,
} from "../../model/submissions";
import { resolveEventFlyer } from "../../../events/components/event-modal/eventModalImage";
import AdminSubmissionStatusBadge from "./AdminSubmissionStatusBadge";
import AdminActionMenu from "../common/AdminActionMenu";
import AdminSortableHeader from "../common/AdminSortableHeader";
import AdminTableLoading from "../common/AdminTableLoading";
import AdminTableEmpty from "../common/AdminTableEmpty";
import "./AdminSubmissionsTable.css";

import "../common/AdminTables.css";

export type SubmissionRowAction = "reject" | "view";

interface AdminSubmissionsTableProps {
  submissions: EventSubmission[];
  sort: SubmissionSort;
  onSortChange: (key: SubmissionSortKey) => void;
  onAction: (action: SubmissionRowAction, submission: EventSubmission) => void;
  busy?: boolean;
  errorId?: string | null;
  error?: string | null;
  isLoading?: boolean;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function SubmissionCell({ submission }: { submission: EventSubmission }) {
  const title = (submission.submitted_data?.title as string) || "Untitled Event";
  const date = submission.submitted_data?.event_date as string | undefined;
  const location = submission.submitted_data?.location as string | undefined;
  const imageUrl = submission.submitted_data?.image_url as string | undefined;
  const rawStyles = submission.submitted_data?.dance_styles;
  const danceStyles = Array.isArray(rawStyles)
    ? rawStyles.filter((style): style is string => typeof style === "string")
    : [];

  return (
    <div className="admin-submissions-table__event">
      <img
        className="admin-submissions-table__flyer"
        src={resolveEventFlyer({
          imageUrl: imageUrl ?? "",
          calendarId: submission.submitted_data?.event_type as string | undefined,
          danceStyles,
        })}
        alt=""
        loading="lazy"
        width={56}
        height={70}
      />
      <div className="admin-submissions-table__event-copy">
        <div className="admin-submissions-table__title">{title}</div>
        <div className="admin-submissions-table__meta">
          <span>
            <User size={14} aria-hidden="true" />
            {submission.submitter_name || "Anonymous"}
          </span>
          <span>
            <Mail size={14} aria-hidden="true" />
            {submission.submitter_email || "No email"}
          </span>
        </div>
        {(date || location) && (
          <div className="admin-submissions-table__event-facts">
            {date && (
              <span>
                <CalendarDays size={14} aria-hidden="true" />
                {new Date(date).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
            {location && (
              <span>
                <MapPin size={14} aria-hidden="true" />
                {location}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminSubmissionsTable({
  submissions,
  sort,
  onSortChange,
  onAction,
  busy,
  error,
  isLoading = false,
}: AdminSubmissionsTableProps) {

  if (isLoading) {
    return <AdminTableLoading label="Loading submissions…" colSpan={4} />;
  }

  if (submissions.length === 0) {
    return <AdminTableEmpty title="No submissions found." />;
  }
  return (
    <div
      className="admin-submissions-table-container"
      role="region"
      aria-label="Submissions table"
      tabIndex={0}
    >
      {error && <div className="admin-banner admin-banner--error">{error}</div>}
      <table className="admin-submissions-table">
        <caption className="admin-visually-hidden">Event submissions</caption>
        <thead>
          <tr>
            <AdminSortableHeader
              label="Event Details"
              sortKey="event"
              sort={sort}
              onSortChange={onSortChange}
              buttonClassName="admin-submissions-table__sort-btn"
            />
            <th scope="col">Status</th>
            <AdminSortableHeader
              label="Submitted At"
              sortKey="submitted"
              sort={sort}
              onSortChange={onSortChange}
              buttonClassName="admin-submissions-table__sort-btn"
            />
            <th scope="col" className="admin-submissions-table__actions-header">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {submissions.map((submission) => (
            <tr
              key={submission.id}
              data-status={submission.status}
              className={busy ? "admin-submissions-table__row--busy" : ""}
            >
              <td>
                <SubmissionCell submission={submission} />
              </td>
              <td>
                <AdminSubmissionStatusBadge status={submission.status} />
              </td>
              <td>
                <div className="admin-submissions-table__date">
                  <Clock size={14} aria-hidden="true" />
                  {formatDate(submission.submitted_at)}
                </div>
              </td>
              <td className="admin-submissions-table__actions">
                <button
                  type="button"
                  className="desk__action desk__action--set"
                  aria-label={`Review ${submission.submitted_data?.title || "submission"}`}
                  onClick={() => onAction("view", submission)}
                >
                  Review
                </button>
                <AdminActionMenu
                  label={`Actions for ${submission.submitted_data?.title || "submission"}`}
                  items={[{ id: "reject", label: "Reject", onSelect: () => onAction("reject", submission) }]}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
