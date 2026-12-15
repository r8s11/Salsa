import { useId, useState, type FormEvent } from "react";

export interface ApplicationField {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "textarea" | "select";
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
}

export interface Acknowledgement {
  id: string;
  text: string;
}

export type ApplicationState = "idle" | "submitting" | "success" | "failed";

export interface PromoterApplicationFormProps {
  fields: ApplicationField[];
  acknowledgements?: Acknowledgement[];
  /** Supplied by the parent when applications are reviewed before approval. */
  reviewNotice?: string;
  onSubmit: (values: Record<string, string>, acknowledged: string[]) => void;
  state?: ApplicationState;
  errors?: Record<string, string>;
  errorMessage?: string | null;
  validate?: (values: Record<string, string>, acknowledged: string[]) => Record<string, string>;
}

export function PromoterApplicationForm({
  fields,
  acknowledgements = [],
  reviewNotice,
  onSubmit,
  state = "idle",
  errors = {},
  errorMessage = null,
  validate,
}: PromoterApplicationFormProps) {
  const id = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [acknowledged, setAcknowledged] = useState<string[]>([]);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const submitting = state === "submitting";
  const shownErrors = { ...localErrors, ...errors };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const required = fields.filter((f) => f.required && !values[f.name]?.trim());
    const missingAck = acknowledgements.filter((a) => !acknowledged.includes(a.id));
    const problems: Record<string, string> = {};
    for (const field of required) problems[field.name] = `${field.label} is required.`;
    if (missingAck.length) problems.acknowledgements = "Please accept the statements above.";
    const custom = validate?.(values, acknowledged) ?? {};
    const all = { ...problems, ...custom };
    setLocalErrors(all);
    if (Object.keys(all).length) return;
    onSubmit(values, acknowledged);
  };

  if (state === "success") {
    return (
      <div role="status">
        <h1>Application received</h1>
        <p>{reviewNotice ?? "We will be in touch after review."}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Promoter application">
      <h1>Become a promoter</h1>
      {reviewNotice && <p>{reviewNotice}</p>}
      {fields.map((field) => {
        const error = shownErrors[field.name];
        const fieldId = `${id}-${field.name}`;
        const shared = {
          id: fieldId,
          name: field.name,
          required: field.required,
          disabled: submitting,
          "aria-invalid": !!error,
          "aria-describedby": [field.help ? `${fieldId}-help` : null, error ? `${fieldId}-error` : null].filter(Boolean).join(" ") || undefined,
        };
        return (
          <div key={field.name}>
            <label htmlFor={fieldId}>
              {field.label}
              {field.required && <span aria-hidden="true"> *</span>}
            </label>
            {field.type === "textarea" ? (
              <textarea {...shared} value={values[field.name] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))} />
            ) : field.type === "select" ? (
              <select {...shared} value={values[field.name] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}>
                <option value="">Choose…</option>
                {field.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input {...shared} type={field.type ?? "text"} value={values[field.name] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))} />
            )}
            {field.help && <p id={`${fieldId}-help`}>{field.help}</p>}
            {error && (
              <p id={`${fieldId}-error`} role="alert">
                {error}
              </p>
            )}
          </div>
        );
      })}
      {acknowledgements.length > 0 && (
        <fieldset>
          <legend>Acknowledgements</legend>
          {acknowledgements.map((ack) => (
            <label key={ack.id}>
              <input
                type="checkbox"
                checked={acknowledged.includes(ack.id)}
                disabled={submitting}
                onChange={(e) => setAcknowledged((current) => (e.target.checked ? [...current, ack.id] : current.filter((x) => x !== ack.id)))}
              />
              {ack.text}
            </label>
          ))}
          {shownErrors.acknowledgements && (
            <p role="alert">{shownErrors.acknowledgements}</p>
          )}
        </fieldset>
      )}
      {state === "failed" && (
        <p role="alert">{errorMessage ?? "Your application was not sent. Please try again."}</p>
      )}
      <button type="submit" disabled={submitting}>
        {submitting ? "Sending…" : "Submit application"}
      </button>
    </form>
  );
}
export default PromoterApplicationForm;
