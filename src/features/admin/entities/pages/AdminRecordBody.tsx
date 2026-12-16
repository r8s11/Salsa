import { ArrowUpRight, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { AdminPendingListingRequestsNote } from "../components/AdminPendingListingRequestsNote";
import AdminDjGigsSection from "../components/AdminDjGigsSection";
import AdminSectionCard from "../../components/common/AdminSectionCard";
import { formatAdminMediumDate } from "../../model/dateFormat";
import { QUALITY_ISSUE_FIELDS, statusText, type AdminEntityRow, type EntityKind } from "../model";
import AdminEntityPendingSubmissions from "../components/AdminEntityPendingSubmissions";
import AdminEntityTeamSection from "../components/AdminEntityTeamSection";

/** One row of the record sheet. `ident` values are read character by character (DESIGN.md › Record Pages). */
export type RecordField = { label: string; value: string; as?: "ident" | "link" | "prose" };

function FieldValue({ field, flagged }: { field: RecordField; flagged: boolean }) {
  if (!field.value) {
    return flagged
      ? <span className="admin-entity-page__none admin-entity-page__none--flagged"><TriangleAlert size={12} aria-hidden="true" />Not set · flagged</span>
      : <span className="admin-entity-page__none">Not set</span>;
  }
  if (field.as === "link") {
    return <a className="admin-entity-page__link admin-entity-page__ident" href={field.value} target="_blank" rel="noreferrer">{field.value}<ArrowUpRight size={14} aria-hidden="true" /></a>;
  }
  const className = field.as === "ident" ? "admin-entity-page__ident" : field.as === "prose" ? "admin-entity-page__prose" : undefined;
  return <span className={className}>{field.value}</span>;
}

interface AdminRecordBodyProps {
  fields: RecordField[];
  kind: EntityKind;
  current: AdminEntityRow;
  labels: { singular: string; plural: string };
}

/** The record view under the header: the details sheet, then the event, submission and team sections that apply to this kind. */
export function AdminRecordBody({ fields, kind, current, labels }: AdminRecordBodyProps) {
  const flagged = new Set(current.quality_issues.flatMap((issue) => QUALITY_ISSUE_FIELDS[issue] ?? []));
  return (
    <>
      <section className="admin-card admin-entity-page__sheet" aria-labelledby="entity-details-title">
        <h2 id="entity-details-title">Details</h2>
        <dl className="admin-entity-page__fields">
          {fields.map((field) => <div key={field.label} className="admin-entity-page__field"><dt>{field.label}</dt><dd><FieldValue field={field} flagged={flagged.has(field.label)} /></dd></div>)}
        </dl>
      </section>
      {(kind === "instructor" || kind === "dj") && current.id && <AdminPendingListingRequestsNote kind={kind} id={current.id} />}
      {kind === "dj" && current.id ? <AdminDjGigsSection djId={current.id} linkedEvents={current.linked_events} /> : <AdminSectionCard headingId="entity-events-title" title="Linked events" count={current.linked_events.length} className="admin-entity-page__linked">
        {current.linked_events.length ? <ul>{current.linked_events.map((event) => <li key={event.id}>
          <Link className="admin-entity-page__event" to={`/admin/events?edit=${event.id}`}>{event.title}</Link>
          <span className="admin-entity-page__event-meta"><time dateTime={event.event_date}>{formatAdminMediumDate(event.event_date)}</time><span className="admin-entity-page__event-status">{statusText(event.status)}</span></span>
        </li>)}</ul> : <p className="admin-entity-page__quiet">No linked events.</p>}
      </AdminSectionCard>}
      {(kind === "organizer" || kind === "school" || kind === "instructor") && current.id && <AdminEntityPendingSubmissions kind={kind} id={current.id} singular={labels.singular} />}
      {(kind === "school" || kind === "instructor" || kind === "dj") && current.id && <AdminEntityTeamSection kind={kind} id={current.id} />}
    </>
  );
}
