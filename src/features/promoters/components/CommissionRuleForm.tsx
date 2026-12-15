import { useState, type FormEvent } from "react";

export interface CommissionRuleField {
  name: string;
  label: string;
  kind: "text" | "percent" | "amount" | "date" | "select" | "textarea";
  required?: boolean;
  options?: { value: string; label: string }[];
  help?: string;
}

export type CommissionRuleValues = Record<string, string>;

export interface CommissionRuleFormProps {
  fields: CommissionRuleField[];
  initialValues?: CommissionRuleValues;
  mode?: "create" | "edit";
  onSubmit: (values: CommissionRuleValues) => void;
  errors?: Record<string, string>;
  submitting?: boolean;
  disabled?: boolean;
}

export function CommissionRuleForm({ fields, initialValues = {}, mode = "create", onSubmit, errors = {}, submitting = false, disabled = false }: CommissionRuleFormProps) {
  const [values, setValues] = useState<CommissionRuleValues>(initialValues);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState(false);
  const locked = submitting || disabled;
  const dirty = Object.keys(values).some((k) => (values[k] ?? "") !== (initialValues[k] ?? ""));
  const shown = { ...localErrors, ...errors };
  const set = (name: string, value: string) => setValues((v) => ({ ...v, [name]: value }));
  const review = (e: FormEvent) => {
    e.preventDefault();
    const problems: Record<string, string> = {};
    for (const f of fields) if (f.required && !values[f.name]?.trim()) problems[f.name] = `${f.label} is required.`;
    setLocalErrors(problems);
    if (Object.keys(problems).length === 0) setReviewing(true);
  };
  const term = (f: CommissionRuleField) => {
    const raw = values[f.name];
    if (!raw) return null;
    const option = f.options?.find((o) => o.value === raw);
    return `${f.label}: ${option?.label ?? raw}`;
  };
  return (
    <form onSubmit={review} noValidate aria-label={mode === "create" ? "New commission rule" : "Edit commission rule"}>
      <h2>{mode === "create" ? "New commission rule" : "Edit commission rule"}</h2>
      <p>Commission amounts are worked out by the server from these terms.</p>
      {fields.map((f) => {
        const id = `rule-${f.name}`;
        const error = shown[f.name];
        const shared = {
          id,
          name: f.name,
          disabled: locked,
          "aria-invalid": !!error,
          "aria-describedby": [f.help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined,
        };
        return (
          <div key={f.name}>
            <label htmlFor={id}>
              {f.label}
              {f.required && <span aria-hidden="true"> *</span>}
            </label>
            {f.kind === "select" ? (
              <select {...shared} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)}>
                <option value="">Choose…</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.kind === "textarea" ? (
              <textarea {...shared} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} />
            ) : (
              <input
                {...shared}
                type={f.kind === "date" ? "date" : f.kind === "percent" ? "number" : f.kind === "amount" ? "number" : "text"}
                inputMode={f.kind === "amount" ? "decimal" : undefined}
                step={f.kind === "percent" || f.kind === "amount" ? "any" : undefined}
                value={values[f.name] ?? ""}
                onChange={(e) => set(f.name, e.target.value)}
              />
            )}
            {f.help && <p id={`${id}-help`}>{f.help}</p>}
            {error && (
              <p id={`${id}-error`} role="alert">
                {error}
              </p>
            )}
          </div>
        );
      })}
      {dirty && !reviewing && <p role="status">You have unsaved changes.</p>}
      {reviewing ? (
        <section aria-label="Review rule terms">
          <h3>Review</h3>
          <dl>
            {fields.map((f) => {
              const t = term(f);
              return t ? (
                <div key={f.name}>
                  <dt>{f.label}</dt>
                  <dd>{t.split(": ").slice(1).join(": ")}</dd>
                </div>
              ) : null;
            })}
          </dl>
          <p>Check the terms. The server applies this rule once you save.</p>
          <button type="button" disabled={locked} onClick={() => onSubmit(values)}>
            {submitting ? "Saving…" : mode === "create" ? "Create rule" : "Save changes"}
          </button>
          <button type="button" disabled={locked} onClick={() => setReviewing(false)}>
            Keep editing
          </button>
        </section>
      ) : (
        <button type="submit" disabled={locked}>
          Review terms
        </button>
      )}
    </form>
  );
}
export default CommissionRuleForm;
