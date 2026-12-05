import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import WorkspaceFrame from "../../workspaces/components/WorkspaceFrame";
import { workspacePath } from "../../workspaces/model";
import { assignInquiries, readProviderInquiry, replyToProviderInquiry, revokeInquiries, setProviderInquiryStatus } from "../api/inquiryRepo";
import { InquiryConversation, InquiryUnavailable } from "../components/InquiryConversation";
import { InquiryHandledBy } from "../components/InquiryHandledBy";
import type { InquiryAdapter } from "../hooks/useInquiryConversation";
import { instructorInboxKey } from "../model";
import "../components/inquiries.css";

export default function InstructorInquiryPage() {
  const { id = "", inquiryId = "" } = useParams();
  const queryClient = useQueryClient();
  const back = <Link className="inq-link" to={workspacePath("instructor", id, "inquiries")}>All inquiries</Link>;
  const adapter: InquiryAdapter = {
    side: "provider",
    providerRole: "instructor",
    key: ["instructor-inquiry", inquiryId],
    // The first read marks a new inquiry Viewed on the server.
    read: () => readProviderInquiry(inquiryId),
    reply: (body, clientKey) => replyToProviderInquiry(inquiryId, body, clientKey),
    setStatus: (status) => setProviderInquiryStatus(inquiryId, status),
    related: [instructorInboxKey(id)],
  };
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: adapter.key });
    void queryClient.invalidateQueries({ queryKey: instructorInboxKey(id) });
  };
  return (
    <WorkspaceFrame kind="instructor" id={id} section="Inquiry" denied={<InquiryUnavailable />}>
      {() => (
        <div className="ws-body ws-body--measure inq-thread">
          {back}
          <InquiryConversation
            adapter={adapter}
            unavailable={<InquiryUnavailable>{back}</InquiryUnavailable>}
            after={(thread) => (
              <InquiryHandledBy
                thread={thread}
                onAssign={async (username) => {
                  await assignInquiries([inquiryId], username);
                  refresh();
                }}
                onRevoke={async () => {
                  await revokeInquiries([inquiryId]);
                  refresh();
                }}
              />
            )}
          />
        </div>
      )}
    </WorkspaceFrame>
  );
}
