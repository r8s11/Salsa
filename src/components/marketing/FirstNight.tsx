import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import "./FirstNight.css";

/**
 * Homepage path for dancers who have never been. It points at the calendar
 * (classes and workshops are event types there) and at the checklist, and it
 * makes no level claim: the host writes the level in the listing.
 */
export default function FirstNight({ calendarPath = "/calendar" }: { calendarPath?: string }) {
  return (
    <section className="first-night" aria-labelledby="first-night-title">
      <div className="container first-night__inner">
        <h2 id="first-night-title" className="first-night__title">
          New to salsa or bachata?
        </h2>
        <p className="first-night__body">
          Start with a class or workshop. The host writes the level in the listing, so read it before
          you go &mdash; a class is not automatically a beginner class. You can browse and read the
          checklist without an account.
        </p>
        <div className="first-night__actions">
          <Link className="first-night__link first-night__link--primary" to={calendarPath}>
            Find a class or workshop <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link className="first-night__link" to="/help/dancers#your-first-night">
            Your first night: what to check
          </Link>
          <Link className="first-night__link" to="/help/primera-noche" lang="es">
            Tu primera noche: guía en español
          </Link>
        </div>
      </div>
    </section>
  );
}