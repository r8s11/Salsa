export interface PromoterProgramMetrics {
  activePromoters?: number;
  invitationsAwaitingResponse?: number;
  assignedEvents?: number;
  trackedReferrals?: number;
  attributedRegistrations?: number;
}

export interface PromoterProgramAction {
  label: string;
  onAction: () => void;
}

export interface PromoterProgramOverviewProps {
  metrics?: PromoterProgramMetrics;
  actions?: PromoterProgramAction[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  canView?: boolean;
}

const METRICS: [keyof PromoterProgramMetrics, string, string][] = [
  ["activePromoters", "Active promoters", "Promoters with an active status on the program."],
  ["invitationsAwaitingResponse", "Invitations waiting", "Invitations sent that have not been answered."],
  ["assignedEvents", "Assigned events", "Events a promoter is assigned to."],
  ["trackedReferrals", "Tracked referrals", "Visits that arrived through a promoter link."],
  ["attributedRegistrations", "Attributed registrations", "Registrations credited to a promoter."],
];

export function PromoterProgramOverview({
  metrics,
  actions = [],
  loading = false,
  error = null,
  onRetry,
  canView = true,
}: PromoterProgramOverviewProps) {
  if (!canView) {
    return <p>You do not have permission to view the promoter program.</p>;
  }
  if (loading) {
    return <p role="status">Loading the promoter program…</p>;
  }
  if (error) {
    return (
      <div role="alert">
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }
  const shown = METRICS.filter(([key]) => metrics?.[key] !== undefined);
  return (
    <section aria-label="Promoter program">
      <h2>Promoter program</h2>
      {shown.length === 0 ? (
        <p>No promoter activity yet. Invite your first promoter to begin.</p>
      ) : (
        <dl>
          {shown.map(([key, label, definition]) => (
            <div key={key}>
              <dt title={definition}>{label}</dt>
              <dd>{metrics?.[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {actions.length > 0 && (
        <div role="group" aria-label="Promoter program actions">
          {actions.map((action) => (
            <button key={action.label} type="button" onClick={action.onAction}>
              {action.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
export default PromoterProgramOverview;
