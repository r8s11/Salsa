import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import WorkspaceFrame from "../components/WorkspaceFrame";
import { errorMessage } from "../hooks/useEntityWorkspace";
import { fetchDjStats } from "../api/workspacesRepo";
import type { DjMetricTotals } from "../model";

const METRICS: { key: keyof DjMetricTotals; label: string }[] = [
  { key: "visit", label: "Visits" },
  { key: "music_play", label: "Music plays" },
  { key: "share", label: "Shares" },
  { key: "event_click", label: "Event clicks" },
];

export default function DjStatsPage() {
  const { id = "" } = useParams();
  return <WorkspaceFrame kind="dj" id={id} section="Stats">{() => <StatsBody id={id} />}</WorkspaceFrame>;
}

function StatsBody({ id }: { id: string }) {
  const stats = useQuery({ queryKey: ["dj-stats", id], queryFn: () => fetchDjStats(id) });
  if (stats.isPending) return <p className="ws-note" role="status">Loading stats…</p>;
  if (stats.isError) return <p className="ws-status ws-status--error" role="alert">{errorMessage(stats.error)}</p>;
  const { tracking_since, days_7, days_30, followers, inquiries } = stats.data;
  // No recorded day yet means nothing has been measured, not that everything is zero.
  const tracked = tracking_since !== null;
  return <div className="ws-body ws-body--measure ws-bookings ws-stats">
    {tracked ? (
      <p className="ws-note">Tracking since <time dateTime={tracking_since}>{new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(tracking_since))}</time></p>
    ) : (
      <p className="ws-note">Not tracked yet — counts start once visitors engage with your page.</p>
    )}
    <section aria-labelledby="ws-stats-live">
      <h2 id="ws-stats-live">Right now</h2>
      <ul className="desk__counts ws-figures">
        <li><span className="desk__count"><span className="desk__count-figure">{followers}</span>{followers === 1 ? "follower" : "followers"}</span></li>
        <li><span className="desk__count"><span className="desk__count-figure">{inquiries}</span>{inquiries === 1 ? "booking inquiry" : "booking inquiries"}</span></li>
      </ul>
    </section>
    <Window title="Last 7 days" totals={days_7} tracked={tracked} headingId="ws-stats-7" />
    <Window title="Last 30 days" totals={days_30} tracked={tracked} headingId="ws-stats-30" />
    <p className="ws-note">Counts are approximate: visits are unique visitors per day, anonymous visitors are identified only by a resettable browser id, and each visitor is capped at 50 tracked actions per day. Your own visits are not counted.</p>
  </div>;
}

function Window({ title, totals, tracked, headingId }: { title: string; totals: DjMetricTotals; tracked: boolean; headingId: string }) {
  return <section aria-labelledby={headingId}>
    <h2 id={headingId}>{title}</h2>
    <dl className="ws-stats__grid">
      {METRICS.map(({ key, label }) => <div key={key}>
        <dt>{label}</dt>
        <dd>{tracked ? totals[key] : "Not tracked yet"}</dd>
      </div>)}
    </dl>
  </section>;
}
