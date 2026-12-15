export interface SegmentAttribute {
  key: string;
  label: string;
  operators: string[];
  /** "choice" renders the supplied options, "text" a plain input, "date" a date input. */
  valueKind?: "text" | "choice" | "date";
  options?: { value: string; label: string }[];
  description?: string;
}

export interface SegmentCondition {
  id: string;
  attribute: string;
  operator: string;
  value: string;
}

export interface SegmentRule {
  id: string;
  match: "all" | "any";
  conditions: SegmentCondition[];
}

export interface SegmentRuleEditorProps {
  /** The approved segmentation schema; nothing outside it is ever offered. */
  attributes: SegmentAttribute[];
  rule: SegmentRule;
  onChange: (rule: SegmentRule) => void;
  /** AND/OR grouping is offered only when the contract supports it. */
  allowMatchMode?: boolean;
  label?: string;
}

export function SegmentRuleEditor({ attributes, rule, onChange, allowMatchMode = false, label = "Rule group" }: SegmentRuleEditorProps) {
  const update = (id: string, patch: Partial<SegmentCondition>) =>
    onChange({ ...rule, conditions: rule.conditions.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const add = () => onChange({ ...rule, conditions: [...rule.conditions, { id: `${rule.id}-c${rule.conditions.length + 1}`, attribute: "", operator: "", value: "" }] });
  const remove = (id: string) => onChange({ ...rule, conditions: rule.conditions.filter((c) => c.id !== id) });
  return (
    <fieldset aria-label={label}>
      <legend>{label}</legend>
      {allowMatchMode && (
        <div role="radiogroup" aria-label="Match mode">
          <label>
            <input type="radio" name={`${rule.id}-match`} checked={rule.match === "all"} onChange={() => onChange({ ...rule, match: "all" })} /> Match all
          </label>
          <label>
            <input type="radio" name={`${rule.id}-match`} checked={rule.match === "any"} onChange={() => onChange({ ...rule, match: "any" })} /> Match any
          </label>
        </div>
      )}
      {rule.conditions.length === 0 && <p>No conditions yet.</p>}
      {rule.conditions.map((condition, index) => {
        const attr = attributes.find((a) => a.key === condition.attribute);
        const operators = attr?.operators ?? [];
        const id = `${rule.id}-${condition.id}`;
        const incomplete = !condition.attribute || !condition.operator || (attr?.valueKind !== undefined && attr.valueKind !== "text" && !condition.value);
        return (
          <div key={condition.id}>
            <p>Condition {index + 1}</p>
            <label htmlFor={`${id}-attr`}>Field</label>
            <select
              id={`${id}-attr`}
              value={condition.attribute}
              aria-describedby={attr?.description ? `${id}-desc` : undefined}
              onChange={(e) => update(condition.id, { attribute: e.target.value, operator: "", value: "" })}
            >
              <option value="">Choose a field…</option>
              {attributes.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.label}
                </option>
              ))}
            </select>
            {attr?.description && <p id={`${id}-desc`}>{attr.description}</p>}
            <label htmlFor={`${id}-op`}>Condition</label>
            <select id={`${id}-op`} value={condition.operator} disabled={!attr} onChange={(e) => update(condition.id, { operator: e.target.value })}>
              <option value="">Choose…</option>
              {operators.map((op) => (
                <option key={op} value={op}>
                  {op}
                </option>
              ))}
            </select>
            <label htmlFor={`${id}-val`}>Value</label>
            {attr?.valueKind === "choice" ? (
              <select id={`${id}-val`} value={condition.value} onChange={(e) => update(condition.id, { value: e.target.value })}>
                <option value="">Choose…</option>
                {attr.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input id={`${id}-val`} type={attr?.valueKind === "date" ? "date" : "text"} value={condition.value} onChange={(e) => update(condition.id, { value: e.target.value })} />
            )}
            {incomplete && <p role="alert">This condition needs a field, a condition and a value.</p>}
            <button type="button" onClick={() => remove(condition.id)} aria-label={`Remove condition ${index + 1}`}>
              Remove condition
            </button>
          </div>
        );
      })}
      <button type="button" onClick={add}>
        Add condition
      </button>
    </fieldset>
  );
}
export default SegmentRuleEditor;
