import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import AdminEntitySelect from "../components/AdminEntitySelect";
import AdminViewTabs from "../../components/shell/AdminViewTabs";
import AdminEntityBoard from "../components/AdminEntityBoard";
import { useAdminEntityDirectory } from "../hooks/useAdminEntities";
import { ENTITY_LABELS, entityAdminPath, qualityIssueLabel, statusText, type EntityKind, type EntityStatus } from "../model";
import AdminPageHeader from "../../components/shell/AdminPageHeader";
import AdminEmptyState from "../../components/common/AdminEmptyState";
import AdminErrorBanner from "../../components/common/AdminErrorBanner";
import AdminTableSkeleton from "../../components/common/AdminTableSkeleton";
import { LiquidMetalField } from "@/components/ui/LiquidMetalField";
import "./AdminEntityPages.css";

const STATUS_OPTIONS: { value: EntityStatus | ""; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "needs_review", label: "Needs review" },
  { value: "archived", label: "Archived" },
  { value: "suspended", label: "Suspended" },
];

export default function AdminEntityDirectoryPage({ kind }: { kind: EntityKind }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const requestedStatus = params.get("status") ?? "";
  const supportedStatuses = kind === "organizer"
    ? ["active", "needs_review", "archived", "suspended"]
    : ["active", "needs_review", "archived"];
  const status = supportedStatuses.includes(requestedStatus)
    ? requestedStatus as EntityStatus
    : null;
  const { rows, isLoading, error, refetch } = useAdminEntityDirectory(kind, query, status);
  const labels = ENTITY_LABELS[kind];
  const plural = labels.plural.toLowerCase();
  const singular = labels.singular.toLowerCase();
  const basePath = entityAdminPath(kind);
  const change = (key: "q" | "status", value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });
  const filtered = Boolean(query || status);
  const list = rows ?? [];
  const [view, setView] = useState<"table" | "board">("table");
  const needsReview = list.filter((row) => row.status === "needs_review").length;
  const flagged = list.filter((row) => row.quality_issues.length > 0).length;
  const tally = !isLoading && !error && list.length > 0
    ? `${list.length} ${list.length === 1 ? singular : plural}${filtered ? " matching" : ""} · ${needsReview} need review · ${flagged} with quality flags`
    : null;

  return (
    <div className="admin-entity-page">
      <AdminPageHeader
        title={labels.plural}
        meta={tally}
        actions={<Link className="admin-btn admin-btn--primary" to={`${basePath}/new`}>Create {singular}</Link>}
      />
      {error ? <AdminErrorBanner message={`Could not load ${plural}: ${error}`} onRetry={() => refetch()} retryLabel="Try again" /> : null}
      <section className="admin-card admin-entity-page__directory" aria-label={`${labels.plural} directory`}>
        <form className="admin-entity-page__filters" role="search" aria-label={`${labels.plural} filters`} onSubmit={(event) => { event.preventDefault(); change("q", (event.currentTarget.elements.namedItem("q") as HTMLInputElement).value.trim()); }}>
          <label>
            <span>Search {plural}</span>
            <LiquidMetalField>
              <input key={query} name="q" className="admin-input" type="search" role="searchbox" aria-label={`Search ${plural}`} placeholder="Name or URL slug" defaultValue={query} />
            </LiquidMetalField>
          </label>
          <label>
            <span>Status</span>
            <AdminEntitySelect aria-label="Filter by status" value={requestedStatus} onChange={(event) => change("status", event.target.value)}>
              {STATUS_OPTIONS.filter((option) => kind === "organizer" || option.value !== "suspended").map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </AdminEntitySelect>
          </label>
          <button type="submit" className="admin-btn admin-btn--secondary">Search</button>
        </form>
        <AdminViewTabs
          views={[
            { view: "table", label: "List" },
            { view: "board", label: "Board" },
          ]}
          active={view}
          counts={{ table: list.length, board: list.length }}
          ariaLabel={`View ${plural} as a list or board`}
          selectId="admin-entity-view-select"
          selectLabel={`View ${plural} as`}
          onChange={setView}
        />
        {isLoading ? <AdminTableSkeleton label={`Loading ${plural}…`} /> : null}
        {!isLoading && !error && list.length === 0 ? (
          filtered ? (
            <AdminEmptyState
              align="center"
              title={`No ${plural} match these filters`}
              description={`${query ? `Nothing found for “${query}”` : "Nothing in this status"}. Clear filters to see every listing.`}
              action={<button type="button" className="admin-btn admin-btn--secondary" onClick={clearFilters}>Clear filters</button>}
            />
          ) : (
            <AdminEmptyState
              align="center"
              title={`No ${plural} yet`}
              description={`Use Create ${singular} to add the first listing.`}
            />
          )
        ) : null}
        {list.length > 0 ? (
          view === "board" ? (
            <AdminEntityBoard
              kind={kind}
              rows={list}
              basePath={basePath}
              labels={labels}
            />
          ) : (
            <table className="admin-entity-page__table">
              <caption className="admin-visually-hidden">{labels.plural}</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">City</th>
                  <th scope="col">Events</th>
                  <th scope="col">Quality</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((row) => (
                  <tr key={row.id} className={`admin-entity-page__row admin-entity-page__row--${row.status}`}>
                    <th scope="row" className="admin-entity-page__cell-name">
                      <Link className="admin-entity-page__name" to={`${basePath}/${row.id}`}>{row.name}</Link>
                      <span className="admin-entity-page__slug">{row.slug ? `/${row.slug}` : "No public URL"}</span>
                    </th>
                    <td className="admin-entity-page__cell-city">{row.city ?? <span className="admin-entity-page__none">No city</span>}</td>
                    <td className="admin-entity-page__cell-events">
                      {row.linked_events.length}
                      <span className="admin-entity-page__unit"> {row.linked_events.length === 1 ? "event" : "events"}</span>
                    </td>
                    <td className="admin-entity-page__cell-quality">
                      {row.quality_issues.length > 0
                        ? <ul className="admin-entity-page__flags" aria-label="Quality issues">{row.quality_issues.map((issue) => <li key={issue}>{qualityIssueLabel(issue)}</li>)}</ul>
                        : <span className="admin-entity-page__none">Complete</span>}
                    </td>
                    <td className="admin-entity-page__cell-status">
                      <span className={`admin-entity-page__status admin-entity-page__status--${row.status}`}>{statusText(row.status)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}
      </section>
    </div>
  );
}
