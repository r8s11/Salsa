import { CircleAlert, CircleCheck, Lightbulb } from "lucide-react";
import type { EventReadinessFinding, EventReadinessResult } from "../../../../shared/seo/eventReadiness.mjs";
import "./AdminSubmissionReadinessPanel.css";

interface AdminSubmissionReadinessPanelProps {
  /** The result of evaluateEventReadiness() on the latest saved submission data. */
  readiness: EventReadinessResult | null;
  /** Maps a finding's field to the place a moderator fixes it, if the page has one. */
  fieldTargets?: Partial<Record<string, string>>;
  isLoading?: boolean;
  error?: string | null;
}

function FindingList({
  findings,
  tone,
  fieldTargets,
}: {
  findings: EventReadinessFinding[];
  tone: "blocking" | "advisory";
  fieldTargets: AdminSubmissionReadinessPanelProps["fieldTargets"];
}) {
  return (
    <ul className={`admin-readiness__list admin-readiness__list--${tone}`}>
      {findings.map((finding) => (
        <li key={finding.code} className={`admin-readiness__item admin-readiness__item--${tone}`}>
          <strong>{finding.message}</strong>
          <span className="admin-readiness__correction">{finding.correction}</span>
          <span className="admin-readiness__meta">
            <code>{finding.code}</code>
            {fieldTargets?.[finding.field] && (
              <a href={fieldTargets[finding.field]}>{fieldTargets[finding.field]}</a>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The SEO/AEO readiness of one submission, as a moderator sees it.
 *
 * Informational only: it lists what blocks publication separately from what
 * would only improve the listing, and offers no action that approves,
 * rejects, publishes or rewrites anything. The decision stays the
 * moderator's, and the approval RPC re-checks the same blocking rules from
 * the saved row, so this panel is never the authority.
 */
export default function AdminSubmissionReadinessPanel({
  readiness,
  fieldTargets,
  isLoading = false,
  error = null,
}: AdminSubmissionReadinessPanelProps) {
  if (isLoading && !readiness) {
    return (
      <div className="admin-readiness" role="status">
        <p className="admin-readiness__muted">Checking publishing readiness…</p>
      </div>
    );
  }
  if (error && !readiness) {
    return (
      <div className="admin-readiness" role="alert">
        <p className="admin-readiness__muted">Readiness could not be checked: {error}</p>
      </div>
    );
  }
  if (!readiness) {
    return (
      <div className="admin-readiness">
        <p className="admin-readiness__muted">No saved event data to check yet.</p>
      </div>
    );
  }

  const { blocking, advisory } = readiness;
  return (
    <div className="admin-readiness">
      <h3 className="admin-readiness__title">
        {blocking.length ? (
          <CircleAlert size={16} aria-hidden="true" />
        ) : (
          <CircleCheck size={16} aria-hidden="true" />
        )}
        Publishing readiness
      </h3>
      <p className="admin-readiness__summary" role="status">
        {blocking.length
          ? `${blocking.length} blocking ${blocking.length === 1 ? "issue" : "issues"} from the saved event data. Advisory notes do not block.`
          : advisory.length
            ? `Nothing blocks publication. ${advisory.length} advisory ${advisory.length === 1 ? "note" : "notes"} would improve the listing.`
            : "Nothing blocks publication and no improvements are outstanding."}
      </p>
      {error && (
        <p className="admin-readiness__muted" role="alert">
          Refreshed check failed ({error}); this list is from the last saved data.
        </p>
      )}

      {blocking.length > 0 && (
        <section className="admin-readiness__section" aria-labelledby="readiness-blocking">
          <h4 id="readiness-blocking" className="admin-readiness__section-title admin-readiness__section-title--blocking">
            Must be fixed before publishing ({blocking.length})
          </h4>
          <FindingList findings={blocking} tone="blocking" fieldTargets={fieldTargets} />
        </section>
      )}

      {advisory.length > 0 && (
        <section className="admin-readiness__section" aria-labelledby="readiness-advisory">
          <h4 id="readiness-advisory" className="admin-readiness__section-title admin-readiness__section-title--advisory">
            <Lightbulb size={14} aria-hidden="true" /> Suggestions ({advisory.length})
          </h4>
          <FindingList findings={advisory} tone="advisory" fieldTargets={fieldTargets} />
        </section>
      )}
    </div>
  );
}
