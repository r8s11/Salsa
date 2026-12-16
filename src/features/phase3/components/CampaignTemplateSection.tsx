import type { CampaignTemplate } from "./CampaignTemplateGallery";

const PURPOSES = ["event announcement", "lineup reveal", "reminder", "thank-you"];

export interface CampaignTemplateSectionProps {
  onPurposeChange: ((purpose: string | null) => void) | undefined;
  purposeFilter: string | null;
  visible?: CampaignTemplate[];
  emptyMessage: string;
  onSelect: ((template: CampaignTemplate) => void) | undefined;
}

export function CampaignTemplateSection({
  onPurposeChange,
  purposeFilter,
  visible = [],
  emptyMessage,
  onSelect,
}: CampaignTemplateSectionProps) {
  return (
    <section aria-label="Campaign templates">
      <h2>Campaign templates</h2>
      {onPurposeChange && (
        <label>
          Purpose
          <select
            value={purposeFilter ?? ""}
            onChange={(event) =>
              onPurposeChange(event.target.value === "" ? null : event.target.value)
            }
          >
            <option value="">All purposes</option>
            {PURPOSES.map((purpose) => (
              <option key={purpose} value={purpose}>
                {purpose}
              </option>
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
                <span>
                  {" "}
                  — {template.channel} · {template.category}
                </span>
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
