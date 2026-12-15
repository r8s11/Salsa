export interface CampaignTemplate {
  id: string;
  title: string;
  channel: "email" | "sms" | "mixed";
  category: string;
  /** Campaign purpose, e.g. "event announcement", "lineup reveal", "reminder", "thank-you". */
  purpose: string;
  /** Preview image URL; omit for a text-only summary. */
  preview?: string;
  /** Preview summary line supplied by the parent. */
  summary?: string;
}

export interface CampaignTemplateGalleryProps {
  templates: CampaignTemplate[];
  /** Filter value for purpose (e.g. "event announcement"); null shows all. */
  purposeFilter?: string | null;
  onPurposeChange?: (purpose: string | null) => void;
  /** Called when a template is selected. */
  onSelect?: (template: CampaignTemplate) => void;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
}

const PURPOSES = ["event announcement", "lineup reveal", "reminder", "thank-you"];

export function CampaignTemplateGallery({
  templates,
  purposeFilter = null,
  onPurposeChange,
  onSelect,
  loading = false,
  error = null,
  emptyMessage = "No campaign templates yet.",
}: CampaignTemplateGalleryProps) {
  if (loading) return <p role="status">Loading templates…</p>;
  if (error) return <p role="alert">Could not load templates: {error}</p>;
  const visible = purposeFilter ? templates.filter((t) => t.purpose === purposeFilter) : templates;

  return (
    <section aria-label="Campaign templates">
      <h2>Campaign templates</h2>
      {onPurposeChange && (
        <label>
          Purpose
          <select
            value={purposeFilter ?? ""}
            onChange={(event) => onPurposeChange(event.target.value === "" ? null : event.target.value)}
          >
            <option value="">All purposes</option>
            {PURPOSES.map((purpose) => (
              <option key={purpose} value={purpose}>{purpose}</option>
            ))}
          </select>
        </label>
      )}
      {visible.length === 0 ? (
        <p>{emptyMessage}</p>
      ) : (
        <ul>
          {visible.map((template) => (
            <li key={template.id}>
              <button type="button" onClick={() => onSelect?.(template)}>
                {template.title}
                <span> — {template.channel} · {template.category}</span>
                {template.summary ? <span> · {template.summary}</span> : null}
                {template.preview ? <img src={template.preview} alt="" /> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default CampaignTemplateGallery;
