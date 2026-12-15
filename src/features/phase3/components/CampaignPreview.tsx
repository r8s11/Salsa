import { resolvePreviewPlaceholders } from "../utils/resolvePreviewPlaceholders";

export interface CampaignPreviewDraft {
  id?: string;
  subject?: string;
  body?: string;
  channels?: Array<"email" | "sms">;
}

export interface CampaignPreviewProps {
  /** Supplied campaign draft. Undefined or invalid shape renders the empty state. */
  draft?: CampaignPreviewDraft | null;
  /** Sample values for personalization placeholders such as "{first name}". */
  sampleValues?: Record<string, string>;
  loading?: boolean;
  error?: string | null;
}

export function CampaignPreview({ draft, sampleValues, loading = false, error = null }: CampaignPreviewProps) {
  if (loading) return <p role="status">Loading campaign preview…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!draft || !Array.isArray(draft.channels)) {
    return <p role="status">No campaign draft supplied.</p>;
  }
  const channels = draft.channels.filter((c): c is "email" | "sms" => c === "email" || c === "sms");
  if (channels.length === 0) return <p role="status">No supported channels in draft.</p>;

  return (
    <section aria-label="Campaign preview">
      <h2>Campaign preview</h2>
      {channels.includes("email") ? (
        <div>
          <h3>Email</h3>
          <div data-testid="email-desktop">
            <p><strong>Subject:</strong> {resolvePreviewPlaceholders(draft.subject ?? "", sampleValues)}</p>
            <p>{resolvePreviewPlaceholders(draft.body ?? "", sampleValues)}</p>
          </div>
          <div data-testid="email-mobile">
            <p><strong>Subject:</strong> {resolvePreviewPlaceholders(draft.subject ?? "", sampleValues)}</p>
            <p>{resolvePreviewPlaceholders(draft.body ?? "", sampleValues)}</p>
          </div>
        </div>
      ) : null}
      {channels.includes("sms") ? (
        <div>
          <h3>SMS</h3>
          <p>{resolvePreviewPlaceholders(draft.body ?? "", sampleValues)}</p>
        </div>
      ) : null}
      <p>Sample or personalized preview data is labeled by the substitution rules above.</p>
    </section>
  );
}

export default CampaignPreview;
