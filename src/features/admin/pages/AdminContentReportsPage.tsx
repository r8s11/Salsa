import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Desk, DeskEmpty, DeskError, DeskSkeleton } from "../../../components/desk/Desk";
import AdminPageHeader from "../components/shell/AdminPageHeader";
import AdminConfirmDialog from "../components/common/AdminConfirmDialog";
import { fetchContentReports, resolveContentReport, type ContentReport } from "../api/contentReportsRepo";
import "../../workspaces/components/workspace.css";
import "./AdminContentReportsPage.css";

export default function AdminContentReportsPage() {
  const client = useQueryClient();
  const reports = useQuery({ queryKey: ["admin", "content-reports"], queryFn: fetchContentReports });
  const [decision, setDecision] = useState<{ report: ContentReport; action: "hide" | "dismiss" } | null>(null);
  const [message, setMessage] = useState("");
  const resolve = useMutation({
    mutationFn: ({ report, action }: { report: ContentReport; action: "hide" | "dismiss" }) => resolveContentReport(report.id, action),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["admin", "content-reports"] }); setDecision(null); setMessage("Report resolved."); },
  });
  return <div className="admin-content-reports">
    <AdminPageHeader title="Content Reports" description="Review reports about DJ profiles and guestbook comments." />
    <p role="status">{message}</p>
    <Desk>
      {reports.isPending ? <DeskSkeleton rows={4} /> : reports.isError ? <DeskError message="Couldn’t load reports." onRetry={() => void reports.refetch()} /> : reports.data.length === 0 ? <DeskEmpty>There are no reports waiting for review.</DeskEmpty> :
        <ul className="ws-list">{reports.data.map(report => <li className="ws-row" key={report.id}>
          <span className="ws-row__mark" aria-hidden="true">•</span>
          <div className="ws-row__body"><p className="ws-row__title">{report.target_kind === "dj" ? "DJ profile" : "Comment"}: {report.target_name ?? "Unavailable"}</p>
            <p className="ws-row__meta">{report.reason} · {new Date(report.created_at).toLocaleDateString()}</p>
            {report.comment_body && <p className="ws-inquiry__message">{report.comment_body}</p>}
            {report.note && <p className="ws-inquiry__message">{report.note}</p>}
            {report.target_slug && <Link to={`/dj/${encodeURIComponent(report.target_slug)}${report.target_kind === "comment" ? `#guestbook-comment-${report.target_id}` : ""}`}>View target</Link>}
          </div>
          <div className="ws-row__actions">{report.target_kind === "comment" && <button type="button" className="desk__action" onClick={() => { resolve.reset(); setDecision({ report, action: "hide" }); }}>Hide comment</button>}<button type="button" className="desk__action" onClick={() => { resolve.reset(); setDecision({ report, action: "dismiss" }); }}>Dismiss</button></div>
        </li>)}</ul>}
    </Desk>
    {decision && <AdminConfirmDialog title={decision.action === "hide" ? "Hide this comment?" : "Dismiss this report?"} body={decision.action === "hide" ? "The comment will no longer be public. This action is recorded in the audit log." : "The report will leave the open queue. This action is recorded in the audit log."} confirmLabel={decision.action === "hide" ? "Hide comment" : "Dismiss report"} isBusy={resolve.isPending} tone={decision.action === "hide" ? "danger" : "neutral"} error={resolve.error instanceof Error ? resolve.error.message : null} onCancel={() => setDecision(null)} onConfirm={() => resolve.mutate(decision)} />}
  </div>;
}
