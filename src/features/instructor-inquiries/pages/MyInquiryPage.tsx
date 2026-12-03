import { Link, useParams } from "react-router-dom";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { cancelMyInquiry, readMyInquiry, replyToMyInquiry } from "../api/inquiryRepo";
import { InquiryConversation, InquiryUnavailable } from "../components/InquiryConversation";
import type { InquiryAdapter } from "../hooks/useInquiryConversation";
import { MY_INQUIRIES_KEY } from "../model";
import "../components/inquiries.css";

export default function MyInquiryPage() {
  const { inquiryId = "" } = useParams();
  useDocumentMeta({ title: "Your inquiry · Salsa Segura", description: "A private conversation with an instructor.", robots: "noindex, nofollow" });
  const adapter: InquiryAdapter = {
    side: "requester",
    key: ["my-instructor-inquiry", inquiryId],
    read: () => readMyInquiry(inquiryId),
    reply: (body, clientKey) => replyToMyInquiry(inquiryId, body, clientKey),
    cancel: () => cancelMyInquiry(inquiryId),
    related: [MY_INQUIRIES_KEY],
  };
  const back = <Link className="inq-link" to="/account/inquiries">All your inquiries</Link>;
  return (
    <div className="inq-page">
      {back}
      <InquiryConversation adapter={adapter} unavailable={<InquiryUnavailable>{back}</InquiryUnavailable>} />
    </div>
  );
}
