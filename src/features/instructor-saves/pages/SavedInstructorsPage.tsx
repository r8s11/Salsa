import { Link } from "react-router-dom";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import Button from "../../../components/ui/Button";
import { useSavedInstructors } from "../hooks/useSavedInstructors";
import { useSavedOpportunities } from "../hooks/useSavedOpportunities";
import SavedOpportunitiesFeed from "../components/SavedOpportunitiesFeed";
import { useSaveInstructor } from "../hooks/useSaveInstructor";

export default function SavedInstructorsPage() {
  const pages = useSavedInstructors();
  const { unsave } = useSaveInstructor();
  const opportunities = useSavedOpportunities();
  useDocumentMeta({
    title: "Saved instructors · Salsa Segura",
    description: "Instructors you saved privately.",
    robots: "noindex, nofollow",
  });

  if (pages.isPending || opportunities.isPending) {
    return <p className="inq-hint" role="status">Loading saved instructors…</p>;
  }
  if (pages.isError || opportunities.isError) {
    const error = pages.error ?? opportunities.error;
    return (
      <div className="inq-load-error">
        <p className="inq-error" role="alert">
          {error instanceof Error ? error.message : "We couldn’t load saved instructors."}
        </p>
        <Button variant="secondary" onClick={() => {
          void pages.refetch();
          void opportunities.refetch();
        }}>Try again</Button>
      </div>
    );
  }
  const items = pages.data ?? [];
  const upcoming = opportunities.data ?? [];
  if (items.length === 0) {
    return (
      <div className="inq-page">
        <Link className="inq-link" to="/account">Back to your account</Link>
        <h1>Saved instructors</h1>
        <p className="inq-hint">Save an instructor from their profile to find them here later.</p>
      </div>
    );
  }
  return (
    <div className="inq-page">
      <Link className="inq-link" to="/account">Back to your account</Link>
      <h1>Saved instructors</h1>
      <p className="inq-hint">
        {items.length} saved. Open an instructor’s profile and choose Unsave to remove them.
      </p>
      <ul className="inq-list">
        {items.map((instructor) => (
          <li key={instructor.id} className="inq-row">
            <Link className="inq-row__link" to={`/i/${instructor.slug}`}>
              <span className="inq-row__top">
                <strong>{instructor.name}</strong>
              </span>
              <span className="inq-hint">
                {instructor.city ?? instructor.metro_slug ?? ""}
              </span>
            </Link>
            <button
              type="button"
              className="ui-button ui-button--danger ui-button--compact"
              onClick={() => {
                void unsave.mutateAsync(instructor.id);
              }}
              disabled={unsave.isPending}
              aria-label={`Unsave ${instructor.name}`}
            >
              Unsave
            </button>
          </li>
        ))}
      </ul>
      <SavedOpportunitiesFeed opportunities={upcoming} />
    </div>
  );
}
