import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketQuantitySelector } from "./TicketQuantitySelector";
import { RegistrationQuestionField } from "./RegistrationQuestionField";
import { LeadFollowPreference } from "./LeadFollowPreference";
import { AttendeeDetailsForm } from "./AttendeeDetailsForm";
import { RegistrationQuestionRenderer } from "./RegistrationQuestionRenderer";
import { RegistrationSummary } from "./RegistrationSummary";
import { RegistrationErrorState } from "./RegistrationErrorState";
import { TicketSelector } from "./TicketSelector";
import { RegistrationForm } from "./RegistrationForm";

// Components that have their own typed test file are covered there; this keeps
// a single render check for the rest, with props kept to their current contracts.
describe("tickets smoke", () => {
  it("renders all", () => {
    const noop = vi.fn();
    render(<>
      <TicketQuantitySelector value={2} onChange={noop} />
      <RegistrationQuestionField question="Q?" value="" onChange={noop} />
      <LeadFollowPreference value={false} onChange={noop} />
      <AttendeeDetailsForm value={{ name: "", email: "" }} onChange={noop} />
      <RegistrationQuestionRenderer questions={[{ id: "q", text: "Q?" }]} answers={{}} onChange={noop} />
      <RegistrationSummary ticketName="VIP" quantity={1} total={20} />
      <RegistrationErrorState message="err" onRetry={noop} />
      <TicketSelector options={[{ id: "a", name: "A", price: 10, available: 5 }]} selectedId={null} onSelect={noop} />
      <RegistrationForm attendee={{ name: "", email: "" }} onAttendeeChange={noop} questions={[]} answers={{}} onAnswer={noop} follow={false} onFollowChange={noop} ticketOptions={[]} selectedTicket={null} onSelectTicket={noop} quantity={1} total={0} onSubmit={noop} />
    </>);
    expect(screen.getAllByText(/.*/).length).toBeGreaterThan(0);
  });
});
