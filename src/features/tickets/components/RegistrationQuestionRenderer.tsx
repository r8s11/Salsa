import { RegistrationQuestionField, type RegistrationQuestionType } from "./RegistrationQuestionField";
import { LeadFollowPreference, type DancePreference } from "./LeadFollowPreference";

export interface RegistrationQuestionDefinition {
  id: string;
  text: string;
  required?: boolean;
  type?: RegistrationQuestionType | "dance_preference" | string;
  helpText?: string | null;
  options?: readonly DancePreference[];
}

export interface RegistrationQuestionRendererProps {
  questions: RegistrationQuestionDefinition[];
  answers: Record<string, string>;
  onChange: (id: string, value: string) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}

const DANCE_PREFERENCE_KEY = "__dance_preference";

export function RegistrationQuestionRenderer({
  questions,
  answers,
  onChange,
  errors,
  disabled,
}: RegistrationQuestionRendererProps) {
  if (questions.length === 0) return <p>No extra questions for this event.</p>;
  return (
    <div>
      {questions.map((q) =>
        q.type === "dance_preference" ? (
          <LeadFollowPreference
            key={q.id}
            value={(answers[DANCE_PREFERENCE_KEY] as DancePreference | undefined) ?? null}
            options={q.options ?? []}
            disabled={disabled}
            error={errors?.[q.id]}
            onChange={(value) => onChange(DANCE_PREFERENCE_KEY, value ?? "")}
          />
        ) : (
          <RegistrationQuestionField
            key={q.id}
            question={q.text}
            type={q.type}
            helpText={q.helpText}
            value={answers[q.id] ?? ""}
            required={q.required}
            error={errors?.[q.id]}
            disabled={disabled}
            onChange={(value) => onChange(q.id, value)}
          />
        )
      )}
    </div>
  );
}
export default RegistrationQuestionRenderer;
