export interface CampaignSendConfirmationDialogProps {
  /** Channel, e.g. "email". Supplied by the parent. */
  channel?: string | null;
  /** Audience name and count are shown only when supplied. */
  audienceName?: string | null;
  audienceCount?: (number | null);
  /** Consent summary text; shown only when supplied. */
  consentSummary?: string | null;
  /** Content subject and preview are shown only when supplied. */
  contentSubject?: string | null;
  contentPreview?: string | null;
  /** Timing description; shown only when supplied. */
  timing?: string | null;
  /** Consequential warnings supplied by the parent. */
  warnings?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  error?: string | null;
  onConfirm?: () => void;
  onCancel?: () => void;
}

export function CampaignSendConfirmationDialog({
  channel,
  audienceName,
  audienceCount,
  consentSummary,
  contentSubject,
  contentPreview,
  timing,
  warnings,
  confirmLabel = "Confirm send",
  cancelLabel = "Cancel",
  loading = false,
  error = null,
  onConfirm,
  onCancel,
}: CampaignSendConfirmationDialogProps) {
  if (loading) return <p role="status">Confirming the campaign send…</p>;
  if (error) return <p role="alert">{error}</p>;

  const summary: Array<[string, string]> = [];
  if (channel) summary.push(["Channel", channel]);
  if (audienceName || audienceCount !== undefined) {
    const countSuffix = audienceCount !== undefined ? ` (${audienceCount})` : "";
    summary.push(["Audience", (audienceName ?? "—") + countSuffix]);
  }
  if (consentSummary) summary.push(["Consent", consentSummary]);
  if (contentSubject) summary.push(["Subject", contentSubject]);
  if (contentPreview) summary.push(["Preview", contentPreview]);
  if (timing) summary.push(["Timing", timing]);

  return (
    <section aria-label="Campaign send confirmation">
      <h2>Confirm campaign send</h2>
      <dl>
        {summary.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {warnings && warnings.length > 0 ? (
        <ul>
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}
      <div>
        <button type="button" onClick={() => onConfirm?.()}>{confirmLabel}</button>
        <button type="button" onClick={() => onCancel?.()}>{cancelLabel}</button>
      </div>
    </section>
  );
}

export default CampaignSendConfirmationDialog;
