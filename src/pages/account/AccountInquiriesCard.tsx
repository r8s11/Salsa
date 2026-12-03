import { Link } from "react-router-dom";

/** Every signed-in member can have sent an inquiry; the list itself says when there are none. */
export default function AccountInquiriesCard() {
  return <article className="account-page__card account-page__capability-card">
    <div className="account-page__capability-title-row"><h3>Instructor inquiries</h3></div>
    <p>Read instructors’ replies and continue your conversations.</p>
    <div className="account-page__capability-actions"><Link className="account-page__capability-link account-page__capability-link--primary" to="/account/inquiries">Open your inquiries</Link></div>
  </article>;
}
