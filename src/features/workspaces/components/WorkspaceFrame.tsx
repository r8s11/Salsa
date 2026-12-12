import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Desk, DeskError, DeskSkeleton } from "../../../components/desk/Desk";
import MarginMark from "../../../components/desk/MarginMark";
import { WorkspaceAccessError } from "../api/workspacesRepo";
import { errorMessage, useEntityWorkspace } from "../hooks/useEntityWorkspace";
import { MANAGED_KIND_LABELS, postingPath, type EntityWorkspace, type ManagedKind } from "../model";
import { PUBLIC_PATH_PREFIX } from "../offeringForm";
import { WORKSPACE_ROLE_LABELS, workspaceSections } from "../workspaceSections";
import { ContextHelp } from "../../help/ContextHelp";
import "./workspace.css";

type WorkspaceFrameProps = {
  kind: ManagedKind;
  id: string;
  /** Names the page in the masthead kicker, e.g. "Timetable". */
  section: string;
  children: (workspace: EntityWorkspace) => ReactNode;
  /** Replaces the refused-listing state, for pages that must not differ by why access failed. */
  denied?: ReactNode;
};

/**
 * Everything a workspace page shares: the read, its loading / refused / failed
 * states, the masthead naming the listing and the caller's standing on it, and
 * the links between the listing's pages.
 */
export default function WorkspaceFrame(props: WorkspaceFrameProps) {
  return <VerifiedWorkspaceFrame key={`${props.kind}:${props.id}`} {...props} />;
}

function VerifiedWorkspaceFrame({ kind, id, section, children, denied }: WorkspaceFrameProps) {
  const query = useEntityWorkspace(kind, id);
  const workspace = query.data;

  // A previously successful read does not authorize opening the workspace again.
  if (!query.isFetchedAfterMount || query.isPending) {
    return (
      <Desk>
        <div className="ws" role="status" aria-label="Loading listing">
          <DeskSkeleton rows={5} />
        </div>
      </Desk>
    );
  }

  if (query.error instanceof WorkspaceAccessError) {
    if (denied) return <Desk><div className="ws">{denied}</div></Desk>;
    return (
      <Desk>
        <section className="ws ws-denied" aria-labelledby="ws-denied-title">
          <h1 id="ws-denied-title" className="ws-denied__title">
            You can’t open this listing
          </h1>
          <p className="ws-denied__body">
            {query.error.message} It may have been archived, or your access may have changed.
          </p>
          <Link to="/host" className="desk__action">
            Back to Host
          </Link>
          <ContextHelp context={{ surface: "workspace-denied" }} />
        </section>
      </Desk>
    );
  }

  if (query.isError || !workspace) {
    return (
      <Desk>
        <div className="ws">
          <DeskError
            message={`We couldn’t load this listing. ${errorMessage(query.error)}`}
            onRetry={() => void query.refetch()}
          />
        </div>
      </Desk>
    );
  }

  const { entity, role } = workspace;
  const live = entity.status === "active";
  const awaitingReview = entity.status === "needs_review";
  const state = live ? "set" : awaitingReview ? "unset" : "standing";
  const status = live
    ? "Published"
    : awaitingReview
      ? "Awaiting review"
      : entity.status === "archived" ? "Archived" : "Not public";

  return (
    <Desk>
      <div className="ws">
        <header className="ws-masthead">
          <p className="ws-masthead__kicker">
            {MANAGED_KIND_LABELS[kind]} · {section}
          </p>
          <h1 className="ws-masthead__name">{entity.name}</h1>
          {/* One line of facts. Each separator belongs to the item after it, so
              a fact that wraps never leaves a stray dot ending the line. */}
          <p className="ws-masthead__line ws-masthead__meta">
            <span className="ws-masthead__status" data-state={state}>
              <MarginMark state={state} />
              {status}
            </span>
            <span>Your role: {WORKSPACE_ROLE_LABELS[role]}</span>
            {entity.city && <span>{entity.city}</span>}
            {live && (
              <Link
                to={`${PUBLIC_PATH_PREFIX[kind]}/${entity.slug}`}
                className="ws-masthead__public"
              >
                View public page <ExternalLink size={12} aria-hidden />
              </Link>
            )}
          </p>
          {live && (
            <p className="ws-masthead__line">
              <Link
                to={postingPath(kind, id, entity.slug, role)}
                className="desk__action"
              >
                {kind === "school" ? "Post a one-off event" : "Post an event"}
              </Link>
            </p>
          )}
        </header>

        <nav className="ws-sections" aria-label="Listing pages">
          {workspaceSections(kind, id, role).map(({ key, label, to }) => (
            <NavLink key={key} to={to} end={key === "overview"} className="ws-sections__link">
              {label}
            </NavLink>
          ))}
        </nav>
        {(live || awaitingReview) && (
          <ContextHelp context={{ surface: "workspace", kind, role, published: live }} />
        )}

        {children(workspace)}
      </div>
    </Desk>
  );
}
