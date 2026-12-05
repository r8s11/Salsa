import { useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import WorkspaceFrame from "../../workspaces/components/WorkspaceFrame";
import { workspacePath } from "../../workspaces/model";
import { assignInquiries, fetchInstructorInbox, isInquiryUnavailable, revokeInquiries, type AssignmentFilter } from "../api/inquiryRepo";
import { InquiryBulkActions } from "../components/InquiryBulkActions";
import { InquiryUnavailable } from "../components/InquiryConversation";
import { useInquiryPages } from "../hooks/useInquiryPages";
import { INQUIRY_STATUSES, STATUS_LABELS, instructorInboxKey, type InquiryStatus } from "../model";
import "../components/inquiries.css";

export default function InstructorInquiriesPage() {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind="instructor" id={id} section="Inquiries" denied={<InquiryUnavailable />}>
      {() => <Inbox instructorId={id} />}
    </WorkspaceFrame>
  );
}

const ASSIGNMENT_LABELS: Record<AssignmentFilter, string> = {
  all: "All",
  unassigned: "Unassigned",
  assigned: "Assigned",
};

function Inbox({ instructorId }: { instructorId: string }) {
  const filterId = useId();
  const assignmentId = useId();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<InquiryStatus | "">("");
  const [assignment, setAssignment] = useState<AssignmentFilter>("all");
  const pages = useInquiryPages([...instructorInboxKey(instructorId), status || "all", assignment], (before) =>
    fetchInstructorInbox(instructorId, status || null, before, assignment),
  );
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: instructorInboxKey(instructorId) });
    void queryClient.invalidateQueries({ queryKey: ["instructor-inquiry"] });
  };
  if (pages.isError && isInquiryUnavailable(pages.error)) return <InquiryUnavailable />;
  return (
    <div className="ws-body ws-body--measure inq-thread">
      <p className="inq-hint">
        Private lesson inquiries reach only you. Students read your replies here on Salsa Segura, never your email address.
        Turn inquiries on or off in the <Link className="inq-link" to={`${workspacePath("instructor", instructorId, "profile")}#teaching-intake`}>profile editor</Link>.
      </p>
      <p className="inq-hint">
        Select conversations to hand them to one member. They see only those conversations, and you keep seeing everything.
      </p>
      <div className="inq-filters">
        <div className="inq-filter">
          <label htmlFor={filterId}>Show</label>
          <select id={filterId} value={status} onChange={(event) => setStatus(event.target.value as InquiryStatus | "")}>
            <option value="">All inquiries</option>
            {INQUIRY_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
          </select>
        </div>
        <div className="inq-filter">
          <label htmlFor={assignmentId}>Handled by</label>
          <select id={assignmentId} value={assignment} onChange={(event) => setAssignment(event.target.value as AssignmentFilter)}>
            {(Object.keys(ASSIGNMENT_LABELS) as AssignmentFilter[]).map((value) => (
              <option key={value} value={value}>{ASSIGNMENT_LABELS[value]}</option>
            ))}
          </select>
        </div>
      </div>
      <InquiryBulkActions
        pages={pages}
        hrefFor={(inquiry) => `${workspacePath("instructor", instructorId, "inquiries")}/${inquiry.id}`}
        empty={status || assignment !== "all" ? "No inquiries match these filters." : "No inquiries yet. They appear here when a student sends one."}
        onAssign={async (ids, username) => {
          const result = await assignInquiries(ids, username);
          refresh();
          return result;
        }}
        onRevoke={async (ids) => {
          const count = await revokeInquiries(ids);
          refresh();
          return count;
        }}
      />
    </div>
  );
}
