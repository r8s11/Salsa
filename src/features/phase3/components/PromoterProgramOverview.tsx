export interface PromoterMetric {
  label: string;
  value: number | null;
  description?: string;
}

export interface PromoterProgramOverviewProps {
  metrics: PromoterMetric[];
  loading?: boolean;
  error?: string | null;
  onViewPromoters?: () => void;
  onInvitePromoter?: () => void;
  onViewActivity?: () => void;
  permissionDenied?: boolean;
}

export function PromoterProgramOverview({ metrics = [], loading = false, error = null, onViewPromoters, onInvitePromoter, onViewActivity, permissionDenied = false }: Partial<PromoterProgramOverviewProps> = {}) {
  if (permissionDenied) {
    return <div role="alert">You do not have access to this program overview.</div>;
  }
  if (loading) {
    return <div role="status">Loading promoter program…</div>;
  }
  if (error) {
    return <div role="alert">{error}</div>;
  }
  if (metrics.length === 0) {
    return <div>No promoter metrics available.</div>;
  }
  return (
    <section aria-label="Promoter program overview">
      <h2>Promoter program</h2>
      <div className="metrics">
        {metrics.map((m, i) => (
          <div key={i} className="metric">
            <span>{m.label}</span>
            <strong>{m.value === null ? "—" : m.value}</strong>
            {m.description && <p>{m.description}</p>}
          </div>
        ))}
      </div>
      <div className="actions">
        {onViewPromoters && <button type="button" onClick={onViewPromoters}>View promoters</button>}
        {onInvitePromoter && <button type="button" onClick={onInvitePromoter}>Invite promoter</button>}
        {onViewActivity && <button type="button" onClick={onViewActivity}>View activity</button>}
      </div>
    </section>
  );
}

export default PromoterProgramOverview;