export interface RegistrationQuestionFieldProps { question: string; value: string; onChange: (v: string) => void; required?: boolean; error?: string | null; }
export function RegistrationQuestionField({ question, value, onChange, required = false, error = null }: RegistrationQuestionFieldProps) {
  const id = question.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label htmlFor={id}>{question}{required && " *"}</label>
      <input id={id} value={value} required={required} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default RegistrationQuestionField;
