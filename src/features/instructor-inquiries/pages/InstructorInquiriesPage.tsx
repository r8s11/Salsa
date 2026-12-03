import { useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import WorkspaceFrame from "../../workspaces/components/WorkspaceFrame";
import { workspacePath } from "../../workspaces/model";
import { fetchInstructorInbox, isInquiryUnavailable } from "../api/inquiryRepo";
import { InquiryUnavailable } from "../components/InquiryConversation";
import { InquiryList } from "../components/InquiryList";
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

function Inbox({ instructorId }: { instructorId: string }) {
  const filterId = useId();
  const [status, setStatus] = useState<InquiryStatus | "">("");
  const pages = useInquiryPages([...instructorInboxKey(instructorId), status || "all"], (before) =>
    fetchInstructorInbox(instructorId, status || null, before),
  );
  if (pages.isError && isInquiryUnavailable(pages.error)) return <InquiryUnavailable />;
  return (
    <div className="ws-body ws-body--measure inq-thread">
      <p className="inq-hint">
        Private lesson inquiries reach only you. Students read your replies here on Salsa Segura, never your email address.
        Turn inquiries on or off in the <Link className="inq-link" to={`${workspacePath("instructor", instructorId, "profile")}#teaching-intake`}>profile editor</Link>.
      </p>
      <div className="inq-filter">
        <label htmlFor={filterId}>Show</label>
        <select id={filterId} value={status} onChange={(event) => setStatus(event.target.value as InquiryStatus | "")}>
          <option value="">All inquiries</option>
          {INQUIRY_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
        </select>
      </div>
      <InquiryList
        side="provider"
        pages={pages}
        hrefFor={(inquiry) => `${workspacePath("instructor", instructorId, "inquiries")}/${inquiry.id}`}
        empty={status ? `No ${STATUS_LABELS[status].toLowerCase()} inquiries.` : "No inquiries yet. They appear here when a student sends one."}
      />
    </div>
  );
}
