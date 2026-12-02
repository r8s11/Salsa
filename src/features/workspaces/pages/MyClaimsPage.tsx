import { Link } from "react-router-dom";
import { useClaimInbox } from "../hooks/useClaimInbox";
import { CLAIM_RELATIONSHIP_LABELS, MANAGED_KIND_LABELS, publicEntityPath } from "../model";
import "../../../components/ui/Button.css";
import "./MyClaimsPage.css";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
export default function MyClaimsPage() {
  const { items, isLoading, isError, refetch } = useClaimInbox();
  return <main className="claim-inbox">
    <Link to="/account">Back to Account</Link>
    <h1>Listing claims</h1>
    <p>Track requests to manage existing listings here. To add a listing that is missing, <Link to="/request-listing">request a missing listing</Link> instead.</p>
    {isLoading ? <p role="status">Loading your claims…</p> : isError ?
      <div role="alert"><p>We couldn't load your claims.</p><button type="button" className="ui-button ui-button--secondary" onClick={refetch}>Try again</button></div> :
      items.length === 0 ? <div><p>You haven't claimed any listings yet.</p><Link className="ui-button ui-button--secondary" to="/discover">Browse listings</Link></div> :
      (["open", "decided"] as const).map((section) => {
        const entries = items.filter((item) => item.section === section);
        return entries.length > 0 && <section key={section} aria-labelledby={`claims-${section}`}>
          <h2 id={`claims-${section}`}>{section === "open" ? "Waiting for review" : "Decided"}</h2>
          <ul className="claim-inbox__list">{entries.map(({ claim, stateLabel, summary, action }) =>
            <li key={claim.id} className="claim-inbox__item">
              <h3>{claim.listing_status === "archived" ? claim.name : <Link to={publicEntityPath(claim.kind, claim.slug)}>{claim.name}</Link>}</h3>
              <p className="claim-inbox__meta">{MANAGED_KIND_LABELS[claim.kind]} · {CLAIM_RELATIONSHIP_LABELS[claim.relationship]} · Submitted <time dateTime={claim.created_at}>{dateFormat.format(new Date(claim.created_at))}</time></p>
              <p className="claim-inbox__state">{stateLabel}</p><p>{summary}</p>
              {action?.kind === "view_listing" && <p>Open the listing to see whether you can submit a new claim.</p>}
              {action && <Link className={`ui-button ui-button--${action.kind === "open_workspace" ? "primary" : "secondary"}`} to={action.to}>{action.kind === "view_listing" ? "View listing" : action.label}</Link>}
            </li>)}</ul>
        </section>;
      })}
  </main>;
}
