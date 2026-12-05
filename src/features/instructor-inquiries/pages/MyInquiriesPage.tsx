import { Link } from "react-router-dom";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { fetchAssignedInquiries, fetchMyInquiries } from "../api/inquiryRepo";
import { InquiryList } from "../components/InquiryList";
import { useInquiryPages } from "../hooks/useInquiryPages";
import { MY_ASSIGNED_INQUIRIES_KEY, MY_INQUIRIES_KEY } from "../model";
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
      <AssignedToMe />
    </div>
  );
}

/** Shown only to a member who holds at least one current assignment; everyone else sees nothing. */
function AssignedToMe() {
  const pages = useInquiryPages(MY_ASSIGNED_INQUIRIES_KEY, fetchAssignedInquiries, (row) => ({
    created_at: row.assigned_at ?? row.created_at,
    id: row.id,
  }));
  if (!pages.isSuccess || pages.data.pages.flat().length === 0) return null;
  return (
    <section className="inq-assigned" aria-labelledby="inq-assigned-title">
      <h2 id="inq-assigned-title">Assigned to me</h2>
      <p className="inq-hint">Instructors asked you to handle these conversations. You see only these, and only while they stay assigned to you.</p>
      <InquiryList
        side="provider"
        showInstructor
        pages={pages}
        hrefFor={(inquiry) => `/account/assigned-inquiries/${inquiry.id}`}
        empty=""
      />
    </section>
  );
}
