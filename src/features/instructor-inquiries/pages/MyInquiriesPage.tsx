import { Link } from "react-router-dom";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { fetchMyInquiries } from "../api/inquiryRepo";
import { InquiryList } from "../components/InquiryList";
import { useInquiryPages } from "../hooks/useInquiryPages";
import { MY_INQUIRIES_KEY } from "../model";
import "../components/inquiries.css";
export default function MyInquiriesPage() {
  const pages = useInquiryPages(MY_INQUIRIES_KEY, fetchMyInquiries);
  useDocumentMeta({ title: "Your inquiries · Salsa Segura", description: "Your instructor inquiries.", robots: "noindex, nofollow" });
  return (
    <div className="inq-page">
      <Link className="inq-link" to="/account">Back to your account</Link>
      <h1>Your instructor inquiries</h1>
      <p className="inq-hint">Conversations with instructors you asked about lessons. An inquiry is not a reservation.</p>
      <InquiryList
        side="requester"
        pages={pages}
        hrefFor={(inquiry) => `/account/inquiries/${inquiry.id}`}
        empty="You haven’t sent an instructor inquiry yet. Use Book Instructor on an instructor’s profile to start one."
      />
    </div>
  );
}
