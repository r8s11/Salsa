import { Link } from "react-router-dom";

/** Every signed-in member can save instructors privately; the card links to the list. */
export default function SavedInstructorsCard() {
  return (
    <article className="account-page__card account-page__capability-card">
      <div className="account-page__capability-title-row">
        <h3>Saved instructors</h3>
      </div>
      <p>Instructors you saved from their profiles are listed here, just for you.</p>
      <div className="account-page__capability-actions">
        <Link className="account-page__capability-link account-page__capability-link--primary" to="/account/saved">
          Open saved instructors
        </Link>
      </div>
    </article>
  );
}
