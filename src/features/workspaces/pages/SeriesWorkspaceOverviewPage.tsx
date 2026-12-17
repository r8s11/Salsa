import { Link, useParams } from "react-router-dom";
import { DeskEmpty, DeskMeasure, DeskMeasures } from "../../../components/desk/Desk";
import { useEntityDetail } from "../../entities/hooks/useEntityDetail";
import { seriesPattern } from "../../entities/model/seriesPattern";
import SeriesWorkspaceFrame from "../components/SeriesWorkspaceFrame";
import { seriesPrincipalLabel } from "../seriesModel";
import type { SeriesTeamMember, SeriesWorkspace, WorkspaceRole } from "../model";

export default function SeriesWorkspaceOverviewPage() {
  const { id = "" } = useParams<{ id: string }>();
  return (
    <SeriesWorkspaceFrame section="Overview">
      {({ series, members, role }) => <SeriesOverview id={id} series={series} members={members} role={role} />}
    </SeriesWorkspaceFrame>
  );
}

function SeriesOverview({ id, series, members, role }: { id: string; series: SeriesWorkspace; members: SeriesTeamMember[]; role: WorkspaceRole }) {
  const detail = useEntityDetail("series", series.slug);
  const occurrences = detail.data ? detail.data.upcoming.concat(detail.data.past) : [];
  const pattern = occurrences.length ? seriesPattern(occurrences) : null;
  const canManageTeam = role === "owner" || role === "admin";

  return (
    <div className="ws-body">
      <DeskMeasures>
        <DeskMeasure title="The series" note="Repeating nights that make up this series">
          {detail.isPending ? (
            <p>Loading its nights…</p>
          ) : pattern ? (
            <p>Repeats: {pattern.label}</p>
          ) : occurrences.length ? (
            <p>The repeating schedule is not confirmed; each listed date is its own event.</p>
          ) : (
            <DeskEmpty>No events are listed under this series yet.</DeskEmpty>
          )}
          {detail.data && (
            <p>
              {detail.data.upcoming.length} upcoming · {detail.data.past.length} past ·{" "}
              <Link to={`/series/${series.slug}`}>View public page</Link>
            </p>
          )}
        </DeskMeasure>
        <DeskMeasure
          title="Where it happens"
          note="Set on the series; each event can override it"
        >
          <ul className="desk__list">
            <li className="desk__entry"><span>Organizer</span><span>{series.organizer_name ?? "Not set"}</span></li>
            <li className="desk__entry"><span>Venue</span><span>{series.venue_name ?? "Not set"}</span></li>
          </ul>
        </DeskMeasure>
        <DeskMeasure
          title="The team"
          note={`${members.length} ${members.length === 1 ? "member" : "members"}`}
          link={canManageTeam ? { to: `/host/series/${id}/team`, label: "Manage team" } : undefined}
        >
          {members.length === 0 ? (
            <DeskEmpty>No one manages this series yet.</DeskEmpty>
          ) : (
            <ul className="desk__list">
              {members.slice(0, 6).map((member) => (
                <li key={`${member.principal_kind}:${member.principal_id}`} className="desk__entry">
                  <span>{seriesPrincipalLabel(member)}</span>
                </li>
              ))}
            </ul>
          )}
        </DeskMeasure>
      </DeskMeasures>
    </div>
  );
}
