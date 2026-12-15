export type CampaignStatusValue =
  | "draft"
  | "scheduled"
  | "queued"
  | "sending"
  | "sent"
  | "partially delivered"
  | "failed"
  | "cancelled"
  | "completed"
  | (string & {});

export interface CampaignStatusAction {
  id: string;
  label: string;
}

export interface CampaignStatusPanelProps {
  /** Supplied campaign status. Unknown values pass through unchanged. */
  status?: CampaignStatusValue | null;
  /** Supplied counts; omit fields that are not supplied. */
  counts?: Partial<{ sent: number; delivered: number; failed: number }> | null;
  /** Schedule label or null when not applicable. */
  schedule?: string | null;
  /** Completion timestamp; omit when not applicable. */
  completedAt?: string | null;
  /** Available actions supplied by the parent. */
  actions?: CampaignStatusAction[];
  loading?: boolean;
  error?: string | null;
}

export function CampaignStatusPanel({
  status,
  counts,
  schedule,
  completedAt,
  actions,
  loading = false,
  error = null,
}: CampaignStatusPanelProps) {
  if (loading) return <p role="status">Loading campaign status…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (status === undefined || status === null) {
    return <p role="status">No campaign status supplied.</p>;
  }
  return (
    <section aria-label="Campaign status panel" aria-live="polite">
      <h2>Campaign status</h2>
      <p>Status: {status}</p>
      {counts ? (
        <ul>
          {counts.sent !== undefined ? <li>Sent: {counts.sent}</li> : null}
          {counts.delivered !== undefined ? <li>Delivered: {counts.delivered}</li> : null}
          {counts.failed !== undefined ? <li>Failed: {counts.failed}</li> : null}
        </ul>
      ) : null}
      {schedule ? <p>Schedule: {schedule}</p> : null}
      {completedAt ? <p>Completed: {completedAt}</p> : null}
      {actions && actions.length > 0 ? (
        <ul>
          {actions.map((action) => (
            <li key={action.id}>{action.label}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export default CampaignStatusPanel;
