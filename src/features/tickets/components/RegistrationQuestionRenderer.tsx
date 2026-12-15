import { RegistrationQuestionField, type RegistrationQuestionType } from "./RegistrationQuestionField";
export interface Q { id: string; text: string; required?: boolean; type?: RegistrationQuestionType | string; helpText?: string | null; }
export interface RegistrationQuestionRendererProps { questions: Q[]; answers: Record<string, string>; onChange: (id: string, v: string) => void; errors?: Record<string, string>; disabled?: boolean; }
export function RegistrationQuestionRenderer({ questions, answers, onChange, errors, disabled }: RegistrationQuestionRendererProps) {
  if (questions.length === 0) return <p>No extra questions for this event.</p>;
  return (
    <div>
      {questions.map((q) => (
        <RegistrationQuestionField key={q.id} question={q.text} type={q.type} helpText={q.helpText} value={answers[q.id] ?? ""} required={q.required} error={errors?.[q.id]} disabled={disabled} onChange={(v) => onChange(q.id, v)} />
      ))}
    </div>
  );
}
export default RegistrationQuestionRenderer;
