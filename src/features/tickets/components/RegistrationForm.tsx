import { AttendeeDetailsForm } from "./AttendeeDetailsForm";
import { RegistrationQuestionRenderer } from "./RegistrationQuestionRenderer";
import { TicketSelector } from "./TicketSelector";
import { RegistrationSummary } from "./RegistrationSummary";
export interface RegistrationFormProps { attendee: { name: string; email: string }; onAttendeeChange: (v: { name: string; email: string }) => void; questions: { id: string; text: string; required?: boolean }[]; answers: Record<string, string>; onAnswer: (id: string, v: string) => void; follow: boolean; onFollowChange: (v: boolean) => void; ticketOptions: { id: string; name: string; price: number; available: number; total?: number }[]; selectedTicket: string | null; onSelectTicket: (id: string) => void; quantity: number; total: number; onSubmit: () => void; disabled?: boolean; }
export function RegistrationForm(p: RegistrationFormProps) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); p.onSubmit(); }}>
      <AttendeeDetailsForm value={p.attendee} onChange={p.onAttendeeChange} />
      <RegistrationQuestionRenderer questions={p.questions} answers={p.answers} onChange={p.onAnswer} />
      <label>
        <input type="checkbox" checked={p.follow} disabled={p.disabled} onChange={(e) => p.onFollowChange(e.target.checked)} />
        Follow for updates
      </label>
      <TicketSelector options={p.ticketOptions} selectedId={p.selectedTicket} onSelect={p.onSelectTicket} />
      <RegistrationSummary ticketName={p.selectedTicket ?? "Ticket"} quantity={p.quantity} total={p.total} />
      <button type="submit" disabled={p.disabled}>Register</button>
    </form>
  );
}
export default RegistrationForm;
