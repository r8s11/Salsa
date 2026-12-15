import { useState, type FormEvent, type ReactNode } from "react";
import { SegmentRuleEditor } from "../../phase3/components/SegmentRuleEditor";

export interface SegmentCondition {
  attribute: string;
  operator: string;
  value: string;
}

export interface SegmentRuleGroup {
  id: string;
  /** Only "all" and "any" when the approved contract supports grouping. */
  match?: "all" | "any";
  conditions: SegmentCondition[];
}

export interface SegmentDraft {
  name: string;
  description: string;
  groups: SegmentRuleGroup[];
}

export type SegmentKind = "dynamic" | "saved";

export interface SegmentPreview {
  /** The preview service's formatted size. Never computed here. */
  estimatedSize?: string;
  note?: string;
}

export interface AudienceSegmentBuilderProps {
  initialDraft?: SegmentDraft;
  /** Saves the definition only; membership is evaluated elsewhere. */
  onSave?: (draft: SegmentDraft) => void;
  onPreview?: (draft: SegmentDraft) => void;
  preview?: SegmentPreview | null;
  previewLoading?: boolean;
  /** Labels the segment as dynamic or saved only when the contract has that distinction. */
  kind?: SegmentKind;
  ruleEditor?: (group: SegmentRuleGroup, index: number) => ReactNode;
  attributes?: string[];
}

const emptyGroup = (n: number): SegmentRuleGroup => ({ id: `group-${n}`, match: "all", conditions: [{ attribute: "", operator: "", value: "" }] });

function describeGroup(group: SegmentRuleGroup) {
  const joiner = group.match === "any" ? " or " : " and ";
  const parts = group.conditions.filter((c) => c.attribute).map((c) => `${c.attribute} ${c.operator || "is"} ${c.value || "…"}`);
  return parts.length ? parts.join(joiner) : "No conditions yet";
}

export function AudienceSegmentBuilder({
  initialDraft,
  onSave,
  onPreview,
  preview,
  previewLoading = false,
  kind,
  ruleEditor,
  attributes,
}: AudienceSegmentBuilderProps) {
  const [draft, setDraft] = useState<SegmentDraft>(initialDraft ?? { name: "", description: "", groups: [emptyGroup(1)] });
  const set = (patch: Partial<SegmentDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const addGroup = () => setDraft((d) => ({ ...d, groups: [...d.groups, emptyGroup(d.groups.length + 1)] }));
  const removeGroup = (id: string) => setDraft((d) => ({ ...d, groups: d.groups.filter((g) => g.id !== id) }));
  const incomplete = draft.groups.some((g) => g.conditions.some((c) => !c.attribute || !c.operator));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim() || incomplete) return;
    onSave?.(draft);
  };
  return (
    <section aria-label="Segment builder">
      <h2>Build a segment</h2>
      {kind && <p>This will be a {kind === "dynamic" ? "dynamic segment, updated as your audience changes" : "saved segment, fixed when you save it"}.</p>}
      <form onSubmit={submit} noValidate>
        <label htmlFor="segment-name">Segment name</label>
        <input id="segment-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!draft.name.trim()} />
        <label htmlFor="segment-description">Description (optional)</label>
        <textarea id="segment-description" value={draft.description} onChange={(e) => set({ description: e.target.value })} />
        <section aria-label="Rule groups">
          <h3>Who belongs</h3>
          {draft.groups.map((group, index) => (
            <fieldset key={group.id} aria-label={`Rule group ${index + 1}`}>
              <legend>Rule group {index + 1}</legend>
              <p>Match {group.match === "any" ? "any" : "all"} of these: {describeGroup(group)}</p>
              {ruleEditor ? ruleEditor(group, index) : <SegmentRuleEditor label={describeGroup(group)} />}
              <button type="button" onClick={() => removeGroup(group.id)} disabled={draft.groups.length === 1}>
                Remove group
              </button>
            </fieldset>
          ))}
          <button type="button" onClick={addGroup}>
            Add rule group
          </button>
        </section>
        <section aria-label="Summary">
          <h3>Summary</h3>
          <p>{draft.name.trim() ? `“${draft.name}”` : "Unnamed segment"}: {draft.groups.length} rule group{draft.groups.length === 1 ? "" : "s"}</p>
          <ul>
            {draft.groups.map((g, i) => (
              <li key={g.id}>Group {i + 1}: {describeGroup(g)}</li>
            ))}
          </ul>
        </section>
        {incomplete && <p role="alert">Every condition needs an attribute and an operator before saving.</p>}
        {onPreview && (
          <button type="button" disabled={incomplete} onClick={() => onPreview(draft)}>
            {previewLoading ? "Checking size…" : "Preview size"}
          </button>
        )}
        {preview && (
          <p role="status">
            {preview.estimatedSize ? `About ${preview.estimatedSize} contacts match.` : "The preview service has no size yet."}
            {preview.note && ` ${preview.note}`}
          </p>
        )}
        {onSave && (
          <button type="submit" disabled={!draft.name.trim() || incomplete}>
            Save segment
          </button>
        )}
      </form>
      {attributes && <p>Available attributes: {attributes.join(", ")}</p>}
    </section>
  );
}
export default AudienceSegmentBuilder;
