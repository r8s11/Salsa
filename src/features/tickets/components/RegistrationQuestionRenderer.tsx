import { RegistrationQuestionField } from "./RegistrationQuestionField";
export interface Q { id: string; text: string; required?: boolean; }
export interface RegistrationQuestionRendererProps { questions: Q[]; answers: Record<string, string>; onChange: (id: string, v: string) => void; errors?: Record<string, string>; }
export function RegistrationQuestionRenderer({ questions, answers, onChange, errors }: RegistrationQuestionRendererProps) {
  return (
    <div>
      {questions.map((q) => (
        <RegistrationQuestionField key={q.id} question={q.text} value={answers[q.id] ?? ""} required={q.required} error={errors?.[q.id]} onChange={(v) => onChange(q.id, v)} />
      ))}
    </div>
  );
}
export default RegistrationQuestionRenderer;
