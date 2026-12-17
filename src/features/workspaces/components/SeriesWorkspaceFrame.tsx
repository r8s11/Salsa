import { Link, NavLink, useParams } from "react-router-dom";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { Desk, DeskError, DeskSkeleton } from "../../../components/desk/Desk";
import MarginMark from "../../../components/desk/MarginMark";
import { ContextHelp } from "../../help/ContextHelp";
import { useSeriesTeam } from "../hooks/useSeriesTeam";
import { WORKSPACE_ROLE_LABELS } from "../workspaceSections";
import { seriesSections } from "../seriesSections";
import type { SeriesTeam } from "../model";
import "./workspace.css";

/**
 * Shared frame for a series workspace page: the read, its states, the
 * masthead and the section links. Series have no public edit surface yet, so
 * there is no posting action here.
 */
export default function SeriesWorkspaceFrame({
  section,
  children,
}: {
  section: string;
  children: (team: SeriesTeam) => ReactNode;
}) {
  const { id = "" } = useParams<{ id: string }>();
  return <SeriesFrameBody key={id} id={id} section={section}>{children}</SeriesFrameBody>;
}

function SeriesFrameBody({ id, section, children }: { id: string; section: string; children: (team: SeriesTeam) => ReactNode }) {
  const query = useSeriesTeam(id);

  if (query.isPending) {
    return (
      <Desk>
        <div className="ws" role="status" aria-label="Loading series">
          <DeskSkeleton rows={5} />
        </div>
      </Desk>
    );
  }
  if (query.isError || !query.data) {
    const refused = (query.error as Error | null)?.message ?? "Something went wrong.";
    return (
      <Desk>
        <div className="ws">
          <DeskError message={`We couldn’t open this series. ${refused}`} onRetry={() => void query.refetch()} />
        </div>
      </Desk>
    );
  }

  const team = query.data;
  const { series, role } = team;
  const live = series.status === "active";
  const state = live ? "set" : "unset";
  const sections = seriesSections(id, role);

  return (
    <Desk>
      <div className="ws">
        <header className="ws-masthead">
          <p className="ws-masthead__kicker">Series · {section}</p>
          <h1 className="ws-masthead__name">{series.name}</h1>
          <p className="ws-masthead__line ws-masthead__meta">
            <span className="ws-masthead__status" data-state={state}>
              <MarginMark state={state} />
              {live ? "Published" : series.status === "needs_review" ? "Awaiting review" : series.status === "archived" ? "Archived" : "Not public"}
            </span>
            <span>Your role: {WORKSPACE_ROLE_LABELS[role]}</span>
            {series.city && <span>{series.city}</span>}
            {live && (
              <Link to={`/series/${series.slug}`} className="ws-masthead__public">
                View public page <ExternalLink size={12} aria-hidden />
              </Link>
            )}
          </p>
        </header>

        <nav className="ws-sections" aria-label="Series pages">
          {sections.map(({ key, label, to }) => (
            <NavLink key={key} to={to} end={key === "overview"} className="ws-sections__link">
              {label}
            </NavLink>
          ))}
        </nav>
        {live && <ContextHelp context={{ surface: "workspace", kind: "series", role, published: live }} />}

        {children(team)}
      </div>
    </Desk>
  );
}
