import { Link, useParams } from "react-router-dom";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { readProviderInquiry, replyToProviderInquiry, setProviderInquiryStatus } from "../api/inquiryRepo";
import { InquiryConversation, InquiryUnavailable } from "../components/InquiryConversation";
import type { InquiryAdapter } from "../hooks/useInquiryConversation";
import { MY_ASSIGNED_INQUIRIES_KEY } from "../model";
import "../components/inquiries.css";

/**
 * A conversation an instructor assigned to the signed-in member. The delegate
 * replies, accepts and declines; completing, cancelling and reassigning stay
 * with the instructor. A revoked or reassigned conversation reads as unavailable.
 */
export default function AssignedInquiryPage() {
  const { inquiryId = "" } = useParams();
  useDocumentMeta({ title: "Assigned inquiry · Salsa Segura", description: "A conversation an instructor assigned to you.", robots: "noindex, nofollow" });
  const adapter: InquiryAdapter = {
    side: "provider",
    providerRole: "delegate",
    key: ["assigned-inquiry", inquiryId],
    read: () => readProviderInquiry(inquiryId),
    reply: (body, clientKey) => replyToProviderInquiry(inquiryId, body, clientKey),
    setStatus: (status) => setProviderInquiryStatus(inquiryId, status),
    related: [MY_ASSIGNED_INQUIRIES_KEY],
  };
  const back = <Link className="inq-link" to="/account/inquiries">Your inquiries</Link>;
  return (
    <div className="inq-page">
      {back}
      <InquiryConversation adapter={adapter} unavailable={<InquiryUnavailable>{back}</InquiryUnavailable>} />
    </div>
  );
}
