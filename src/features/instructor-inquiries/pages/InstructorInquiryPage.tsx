import { Link, useParams } from "react-router-dom";
import WorkspaceFrame from "../../workspaces/components/WorkspaceFrame";
import { workspacePath } from "../../workspaces/model";
import { readProviderInquiry, replyToProviderInquiry, setProviderInquiryStatus } from "../api/inquiryRepo";
import { InquiryConversation, InquiryUnavailable } from "../components/InquiryConversation";
import type { InquiryAdapter } from "../hooks/useInquiryConversation";
import { instructorInboxKey } from "../model";
import "../components/inquiries.css";

export default function InstructorInquiryPage() {
  const { id = "", inquiryId = "" } = useParams();
  const back = <Link className="inq-link" to={workspacePath("instructor", id, "inquiries")}>All inquiries</Link>;
  const adapter: InquiryAdapter = {
    side: "provider",
    key: ["instructor-inquiry", inquiryId],
    // The first read marks a new inquiry Viewed on the server.
    read: () => readProviderInquiry(inquiryId),
    reply: (body, clientKey) => replyToProviderInquiry(inquiryId, body, clientKey),
    setStatus: (status) => setProviderInquiryStatus(inquiryId, status),
    related: [instructorInboxKey(id)],
  };
  return (
    <WorkspaceFrame kind="instructor" id={id} section="Inquiry" denied={<InquiryUnavailable />}>
      {() => (
        <div className="ws-body ws-body--measure inq-thread">
          {back}
          <InquiryConversation adapter={adapter} unavailable={<InquiryUnavailable>{back}</InquiryUnavailable>} />
        </div>
      )}
    </WorkspaceFrame>
  );
}
