import { useMemo, useState } from "react";
import AdminConfirmDialog from "../../components/common/AdminConfirmDialog";
import AdminPageHeader from "../../components/shell/AdminPageHeader";
import AdminViewTabs from "../../components/shell/AdminViewTabs";
import { useGeographicCorrection, useGeographicOverview } from "../hooks/useGeographicOverview";
import type { AdminMetroRow, CorrectionPreview, GeographicCorrection } from "../api/geographyRepo";
import "./AdminGeographyPage.css";

type GeographyView = "cities" | "unresolved" | "recent" | "issues";

const VIEWS: { view: GeographyView; label: string }[] = [
  { view: "cities", label: "Cities" },
  { view: "unresolved", label: "Unresolved" },
  { view: "recent", label: "Recently created" },
  { view: "issues", label: "Integrity issues" },
];

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const formatDate = (iso: string) => dateFormat.format(new Date(iso));

function referenceSummary(row: AdminMetroRow): string {
  const entries = Object.entries(row.counts).filter(([, count]) => count > 0);
  if (entries.length === 0) return "No linked records";
  return entries.map(([label, count]) => `${count} ${label}`).join(" · ");
}

type PendingCorrection = { correction: GeographicCorrection; preview: CorrectionPreview | null };

/**
 * Geographic administration (session 443): browse cities and metros, inspect
 * their references, review unresolved locations and integrity issues, and
 * preview a merge or rename before applying it. Every correction goes through
 * the 437 RPCs, which record the administrator and the reason.
 */
export default function AdminGeographyPage() {
  const { overview, loading, error, refetch } = useGeographicOverview();
  const correction = useGeographicCorrection();
  const [view, setView] = useState<GeographyView>("cities");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<PendingCorrection | null>(null);
  const [reason, setReason] = useState("");
  const [target, setTarget] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const metros = overview?.metros;
  const filtered = useMemo(() => {
    const list = metros ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((row) =>
      [row.name, row.slug, row.stateRegion ?? "", row.countryCode].some((value) => value.toLowerCase().includes(needle))
    );
  }, [metros, query]);

  const counts: Record<GeographyView, number> = {
    cities: metros?.length ?? 0,
    unresolved: overview?.unresolved.length ?? 0,
    recent: overview?.recent.length ?? 0,
    issues: overview?.issues.length ?? 0,
  };

  const startCorrection = async (operation: "merge" | "rename", from: AdminMetroRow) => {
    const to = target.trim();
    if (!to) {
      setFormError("Choose the target city first.");
      return;
    }
    if (reason.trim().length < 3) {
      setFormError("Write a short reason. It is kept with the change.");
      return;
    }
    setFormError(null);
    try {
      const preview = await correction.mutateAsync({ operation, from: from.slug, to, reason: reason.trim(), dryRun: true });
      setPending({ correction: { operation, from: from.slug, to, reason: reason.trim(), dryRun: false }, preview });
    } catch (cause) {
      setFormError((cause as Error).message);
    }
  };

  const apply = async () => {
    if (!pending) return;
    try {
      await correction.mutateAsync(pending.correction);
      setPending(null);
      setReason("");
      setTarget("");
    } catch (cause) {
      setFormError((cause as Error).message);
    }
  };

  return (
    <section className="admin-geography">
      <AdminPageHeader
        title="Geography"
        description="Cities, metros and the records that point at them. A correction is previewed first and recorded with your reason."
        meta={overview ? <span className="admin-geography__meta">Loaded {formatDate(overview.generatedAt)}</span> : null}
      />

      {error && (
        <div role="alert" className="admin-geography__error">
          <p>{error}</p>
          <button type="button" className="admin-button" onClick={() => void refetch()}>Retry</button>
        </div>
      )}

      {loading && <p role="status">Loading geography…</p>}

      {overview && (
        <>
          <AdminViewTabs
            views={VIEWS}
            active={view}
            counts={counts}
            ariaLabel="Geography views"
            selectId="geography-view"
            selectLabel="Geography view"
            onChange={setView}
          />

          {view === "cities" && (
            <>
              <label className="admin-geography__filter" htmlFor="geography-search">
                Filter cities
                <input
                  id="geography-search"
                  className="admin-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Name, slug or state"
                />
              </label>
              {filtered.length === 0 ? (
                <p className="admin-geography__empty">No city matches that filter.</p>
              ) : (
                <ul className="admin-geography__list">
                  {filtered.map((row) => (
                    <li key={row.slug} className="admin-geography__row">
                      <div className="admin-geography__row-head">
                        <h3>{row.name}{row.stateRegion ? `, ${row.stateRegion}` : ""}</h3>
                        <span className={`admin-geography__status admin-geography__status--${row.status}`}>{row.status.replace(/_/g, " ")}</span>
                      </div>
                      <p className="admin-geography__slug">{row.slug} · {row.countryCode}{row.latitude != null ? ` · ${row.latitude.toFixed(2)}, ${row.longitude?.toFixed(2)}` : " · no coordinates"}</p>
                      <p className="admin-geography__counts">{referenceSummary(row)}</p>
                      <details className="admin-geography__correct">
                        <summary>Correct this city</summary>
                        <div className="admin-geography__correct-body">
                          <label htmlFor={`target-${row.slug}`}>Target city</label>
                          <select id={`target-${row.slug}`} className="admin-input" value={target} onChange={(event) => setTarget(event.target.value)}>
                            <option value="">Choose a city…</option>
                            {(metros ?? []).filter((entry) => entry.slug !== row.slug && entry.status !== "archived").map((entry) => (
                              <option key={entry.slug} value={entry.slug}>{entry.name}{entry.stateRegion ? `, ${entry.stateRegion}` : ""}</option>
                            ))}
                          </select>
                          <label htmlFor={`reason-${row.slug}`}>Reason</label>
                          <input id={`reason-${row.slug}`} className="admin-input" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why this change is right" />
                          {formError && <p role="alert" className="admin-geography__form-error">{formError}</p>}
                          <div className="admin-geography__actions">
                            <button type="button" className="admin-button" disabled={correction.isPending} onClick={() => void startCorrection("merge", row)}>Preview merge</button>
                            <button type="button" className="admin-button admin-button--quiet" disabled={correction.isPending} onClick={() => void startCorrection("rename", row)}>Preview rename</button>
                          </div>
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {view === "unresolved" && (
            overview.unresolved.length === 0 ? (
              <p className="admin-geography__empty">Every location is resolved.</p>
            ) : (
              <ul className="admin-geography__list">
                {overview.unresolved.map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`} className="admin-geography__row">
                    <div className="admin-geography__row-head">
                      <h3>{entry.name}</h3>
                      <span className="admin-geography__status admin-geography__status--needs_review">{entry.kind}</span>
                    </div>
                    <p className="admin-geography__slug">
                      {[entry.city, entry.stateRegion, entry.country].filter(Boolean).join(", ") || "No address city recorded"}
                    </p>
                    <p className="admin-geography__counts">Created {formatDate(entry.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )
          )}

          {view === "recent" && (
            overview.recent.length === 0 ? (
              <p className="admin-geography__empty">No cities yet.</p>
            ) : (
              <ul className="admin-geography__list">
                {overview.recent.map((entry) => (
                  <li key={entry.slug} className="admin-geography__row">
                    <div className="admin-geography__row-head">
                      <h3>{entry.name}{entry.stateRegion ? `, ${entry.stateRegion}` : ""}</h3>
                    </div>
                    <p className="admin-geography__slug">{entry.slug} · created {formatDate(entry.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )
          )}

          {view === "issues" && (
            overview.issues.length === 0 ? (
              <p className="admin-geography__empty">No region/country mismatches found.</p>
            ) : (
              <ul className="admin-geography__list">
                {overview.issues.map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`} className="admin-geography__row">
                    <div className="admin-geography__row-head">
                      <h3>{entry.name}</h3>
                      <span className="admin-geography__status admin-geography__status--needs_review">{entry.kind}</span>
                    </div>
                    <p className="admin-geography__slug">
                      Region “{entry.stateRegion}” with country {entry.country ?? "unset"}: expected a two-letter state code.
                    </p>
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      )}

      {pending && (
        <AdminConfirmDialog
          title={pending.correction.operation === "merge" ? "Merge these cities?" : "Rename this city?"}
          body={[
            pending.correction.operation === "merge"
              ? `${pending.correction.from} will be archived and every record pointing at it moves to ${pending.correction.to}. Nothing is deleted.`
              : `${pending.correction.from} becomes ${pending.correction.to}. Every record pointing at it follows the rename.`,
            pending.preview
              ? `Affected now: ${Object.entries(pending.preview.references).map(([table, count]) => `${count} in ${table}`).join(", ") || "nothing"}.`
              : "References could not be counted.",
          ].join(" ")}
          confirmLabel={pending.correction.operation === "merge" ? "Merge city" : "Rename city"}
          isBusy={correction.isPending}
          tone="danger"
          error={formError}
          onConfirm={() => void apply()}
          onCancel={() => setPending(null)}
        />
      )}
    </section>
  );
}
