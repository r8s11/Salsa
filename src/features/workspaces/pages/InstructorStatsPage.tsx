import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { DeskError } from "../../../components/desk/Desk";
import InstructorMetricList from "../../../components/desk/InstructorMetricList";
import type { InstructorOwnerStats } from "../../../shared/analytics/instructorStats";
import { fetchInstructorOwnerStats, WorkspaceAccessError } from "../api/workspacesRepo";
import WorkspaceFrame from "../components/WorkspaceFrame";
import WorkspaceQueryState from "../components/WorkspaceQueryState";

const METRICS = ["view", "inquiries", "replied", "two_way", "book_click", "appearance", "accepted", "completed"] as const;
const accessDenied = "Only the verified owner can view these stats.";
const countFormatter = new Intl.NumberFormat("en-US");

export default function InstructorStatsPage() {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind="instructor" id={id} section="Stats" denied={<DeskError message={accessDenied} />}>
      {({ role }) => role === "owner"
        ? <InstructorStatsBody key={id} id={id} />
        : <DeskError message={accessDenied} />}
    </WorkspaceFrame>
  );
}

function InstructorStatsBody({ id }: { id: string }) {
  const stats = useQuery({
    queryKey: ["instructor-owner-stats", id],
    queryFn: () => fetchInstructorOwnerStats(id),
    // Recheck the RPC's controller guard on entry before showing any cached counts.
    refetchOnMount: "always",
  });
  if (stats.isError && stats.error instanceof WorkspaceAccessError) return <DeskError message={accessDenied} />;
  if (stats.isFetching && !stats.isFetchedAfterMount || stats.isPending) {
    return <WorkspaceQueryState pending error={null} pendingLabel="Loading instructor stats…" />;
  }
  if (stats.isError) {
    return <div className="instructor-stats"><DeskError message="We couldn’t load instructor stats." onRetry={() => void stats.refetch()} /></div>;
  }
  return (
    <div className="ws-body ws-body--measure ws-bookings ws-stats instructor-stats">
      <p className="ws-note">Approximate activity for this listing. Both periods use UTC days.</p>
      <StatsWindow title="Last 7 days" metrics={stats.data.days_7} />
      <StatsWindow title="Last 30 days" metrics={stats.data.days_30} />
    </div>
  );
}

function StatsWindow({ title, metrics }: { title: string; metrics: InstructorOwnerStats["days_7"] }) {
  const headingId = useId();
  const { inquiries, book_click: clicks } = metrics;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <InstructorMetricList
        keys={METRICS}
        metrics={metrics}
        afterValue={inquiries.state === "measured" && clicks.state === "measured"
          ? (key) => key === "book_click" && <span>Inquiries: {countFormatter.format(inquiries.value)}</span>
          : undefined}
      />
      <p className="ws-note instructor-stats__note">Counted separately; clicks are not matched to inquiries.</p>
    </section>
  );
}
