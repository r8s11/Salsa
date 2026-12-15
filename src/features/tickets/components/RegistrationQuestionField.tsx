import { useId } from "react";

export type RegistrationQuestionType = "short_text" | "long_text" | "boolean";

export interface RegistrationQuestionFieldProps {
  question: string;
  value: string;
  onChange: (value: string) => void;
  type?: RegistrationQuestionType | string;
  helpText?: string | null;
  required?: boolean;
  disabled?: boolean;
  error?: string | null;
}

export function RegistrationQuestionField({
  question,
  value,
  onChange,
  type = "short_text",
  helpText = null,
  required = false,
  disabled = false,
  error = null,
}: RegistrationQuestionFieldProps) {
  const id = useId();
  const describedBy = [helpText ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  const shared = {
    id,
    required,
    disabled,
    "aria-invalid": !!error,
    "aria-describedby": describedBy,
  };
  return (
    <div>
      <label htmlFor={id}>
        {question}
        {required && <span aria-hidden="true"> *</span>}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {type === "short_text" && (
        <input {...shared} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {type === "long_text" && (
        <textarea {...shared} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {type === "boolean" && (
        <input
          {...shared}
          type="checkbox"
          checked={value === "true"}
          onChange={(e) => onChange(e.target.checked ? "true" : "false")}
        />
      )}
      {type !== "short_text" && type !== "long_text" && type !== "boolean" && (
        <p>{`This question type (${String(type).replace(/[^a-z0-9_ -]/gi, "")}) is not supported here.`}</p>
      )}
      {helpText && <p id={`${id}-help`}>{helpText}</p>}
      {error && (
        <p id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export default RegistrationQuestionField;
