import { AttendeeDetailsForm, type AttendeeDetails } from "./AttendeeDetailsForm";
import { RegistrationQuestionRenderer, type RegistrationQuestionDefinition } from "./RegistrationQuestionRenderer";
import { LeadFollowPreference, type DancePreference } from "./LeadFollowPreference";
import { TicketSelector, type TicketSelectorOption } from "./TicketSelector";
import { RegistrationSummary } from "./RegistrationSummary";
import { RegistrationErrorState, type RegistrationErrorCategory } from "./RegistrationErrorState";

export interface RegistrationFormValues {
  attendee: AttendeeDetails;
  ticketId: string | null;
  quantity: number;
  answers: Record<string, string>;
  dancePreference: DancePreference | null;
  followUpdates: boolean;
}

export interface RegistrationFormProps {
  values: RegistrationFormValues;
  onChange: (values: RegistrationFormValues) => void;
  onSubmit: (values: RegistrationFormValues) => void;
  mode?: "guest" | "account";
  accountEmail?: string | null;
  ticketOptions: TicketSelectorOption[];
  questions?: RegistrationQuestionDefinition[];
  danceOptions?: readonly DancePreference[];
  errors?: { attendee?: Partial<AttendeeDetails>; answers?: Record<string, string>; ticket?: string };
  errorCategory?: RegistrationErrorCategory | null;
  errorMessage?: string | null;
  onRetry?: () => void;
  summary?: { ticketName: string; total?: number; currency?: string };
  disabled?: boolean;
}

export function RegistrationForm({
  values,
  onChange,
  onSubmit,
  mode = "guest",
  accountEmail = null,
  ticketOptions,
  questions = [],
  danceOptions = [],
  errors,
  errorCategory = null,
  errorMessage = null,
  onRetry,
  summary,
  disabled = false,
}: RegistrationFormProps) {
  const set = (patch: Partial<RegistrationFormValues>) => onChange({ ...values, ...patch });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(values);
      }}
      aria-label="Event registration"
    >
      {errorCategory && (
        <RegistrationErrorState category={errorCategory} message={errorMessage ?? undefined} onRetry={onRetry} focusOnMount={false} />
      )}
      <h2>Your details</h2>
      <AttendeeDetailsForm
        value={values.attendee}
        onChange={(attendee) => set({ attendee })}
        errors={errors?.attendee}
        mode={mode}
        accountEmail={accountEmail}
        disabled={disabled}
      />
      <h2>Tickets</h2>
      <TicketSelector
        options={ticketOptions}
        selectedId={values.ticketId}
        onSelect={(ticketId) => set({ ticketId })}
        onQuantityChange={(_, quantity) => set({ quantity })}
        disabled={disabled}
      />
      {errors?.ticket && <p role="alert">{errors.ticket}</p>}
      <h2>Questions</h2>
      <RegistrationQuestionRenderer
        questions={questions}
        answers={values.answers}
        onChange={(id, value) => set({ answers: { ...values.answers, [id]: value } })}
        errors={errors?.answers}
        disabled={disabled}
      />
      {danceOptions.length > 0 && (
        <LeadFollowPreference
          value={values.dancePreference}
          options={danceOptions}
          disabled={disabled}
          onChange={(dancePreference) => set({ dancePreference })}
        />
      )}
      <label>
        <input
          type="checkbox"
          checked={values.followUpdates}
          disabled={disabled}
          onChange={(e) => set({ followUpdates: e.target.checked })}
        />
        Email me about future events
      </label>
      <RegistrationSummary
        ticketName={summary?.ticketName ?? ticketOptions.find((t) => t.id === values.ticketId)?.name ?? "Ticket"}
        quantity={values.quantity}
        total={summary?.total}
        currency={summary?.currency}
        layout="expanded"
      />
      <button type="submit" disabled={disabled}>
        Register
      </button>
    </form>
  );
}
export default RegistrationForm;
