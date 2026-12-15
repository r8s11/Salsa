import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketQuantityInput } from "./TicketQuantityInput";
import { TicketVisibilityControl } from "./TicketVisibilityControl";
import { TicketAvailabilityBadge } from "./TicketAvailabilityBadge";
import { TicketCapacitySummary } from "./TicketCapacitySummary";
import { TicketSalesWindow } from "./TicketSalesWindow";
import { TicketTypeCard } from "./TicketTypeCard";
import { TicketQuantitySelector } from "./TicketQuantitySelector";
import { RegistrationQuestionField } from "./RegistrationQuestionField";
import { LeadFollowPreference } from "./LeadFollowPreference";
import { AttendeeDetailsForm } from "./AttendeeDetailsForm";
import { RegistrationQuestionRenderer } from "./RegistrationQuestionRenderer";
import { RegistrationSummary } from "./RegistrationSummary";
import { RegistrationErrorState } from "./RegistrationErrorState";
import { TicketSelector } from "./TicketSelector";
import { TicketTypeForm } from "./TicketTypeForm";
import { TicketTypeList } from "./TicketTypeList";
import { TicketManagementPanel } from "./TicketManagementPanel";
import { RegistrationForm } from "./RegistrationForm";

describe("tickets smoke", () => {
  it("renders all", () => {
    const noop = vi.fn();
    render(<>
      <TicketQuantityInput value={null} onChange={noop} />
      <TicketVisibilityControl value="public" onChange={noop} />
      <TicketAvailabilityBadge state="limited" detail="3/10" />
      <TicketCapacitySummary sold={4} capacity={10} />
      <TicketSalesWindow startsAt={null} endsAt={null} onChange={noop} />
      <TicketTypeCard name="VIP" price={20} availability="available" onSelect={noop} />
      <TicketQuantitySelector value={2} onChange={noop} />
      <RegistrationQuestionField question="Q?" value="" onChange={noop} />
      <LeadFollowPreference value={false} onChange={noop} />
      <AttendeeDetailsForm value={{ name: "", email: "" }} onChange={noop} />
      <RegistrationQuestionRenderer questions={[{ id: "q", text: "Q?" }]} answers={{}} onChange={noop} />
      <RegistrationSummary ticketName="VIP" quantity={1} total={20} />
      <RegistrationErrorState message="err" onRetry={noop} />
      <TicketSelector options={[{ id: "a", name: "A", price: 10, available: 5 }]} selectedId={null} onSelect={noop} />
      <TicketTypeForm value={{ name: "", price: null, quantity: null, visibility: "public", startsAt: null, endsAt: null }} onChange={noop} onSubmit={noop} />
      <TicketTypeList items={[{ id: "a", name: "A", price: 10, available: 5 }]} />
      <TicketManagementPanel items={[{ id: "a", name: "A", price: 10, available: 5 }]} sold={1} capacity={5} />
      <RegistrationForm attendee={{ name: "", email: "" }} onAttendeeChange={noop} questions={[]} answers={{}} onAnswer={noop} follow={false} onFollowChange={noop} ticketOptions={[]} selectedTicket={null} onSelectTicket={noop} quantity={1} total={0} onSubmit={noop} />
    </>);
    expect(screen.getAllByText(/.*/).length).toBeGreaterThan(0);
  });
});
