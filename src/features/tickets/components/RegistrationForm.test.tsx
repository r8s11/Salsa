import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationForm, type RegistrationFormValues } from "./RegistrationForm";

const VALUES: RegistrationFormValues = {
  attendee: { name: "Ana", email: "ana@example.com" },
  ticketId: "a",
  quantity: 1,
  answers: {},
  dancePreference: null,
  followUpdates: false,
};
const TICKETS = [{ id: "a", name: "GA", price: 10 }];

describe("RegistrationForm", () => {
  it("submits the typed values through the callback", () => {
    const onSubmit = vi.fn();
    render(<RegistrationForm values={VALUES} onChange={vi.fn()} onSubmit={onSubmit} ticketOptions={TICKETS} />);
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(onSubmit).toHaveBeenCalledWith(VALUES);
  });

  it("reports each change as a whole typed value", () => {
    const onChange = vi.fn();
    render(<RegistrationForm values={VALUES} onChange={onChange} onSubmit={vi.fn()} ticketOptions={TICKETS} questions={[{ id: "q1", text: "How did you hear?", type: "short_text" }]} />);
    fireEvent.change(screen.getByLabelText("How did you hear?"), { target: { value: "A friend" } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ answers: { q1: "A friend" }, attendee: VALUES.attendee }));
  });

  it("works without extra questions or dance preferences", () => {
    render(<RegistrationForm values={VALUES} onChange={vi.fn()} onSubmit={vi.fn()} ticketOptions={TICKETS} />);
    expect(screen.getByText("No extra questions for this event.")).toBeInTheDocument();
    expect(screen.queryByText("Dance preference (optional)")).not.toBeInTheDocument();
  });

  it("shows the dance preference only when configured", () => {
    render(<RegistrationForm values={VALUES} onChange={vi.fn()} onSubmit={vi.fn()} ticketOptions={TICKETS} danceOptions={["Lead", "Follow"]} />);
    expect(screen.getByText("Dance preference (optional)")).toBeInTheDocument();
  });

  it("keeps entered values visible when a submission error is shown", () => {
    const onRetry = vi.fn();
    render(<RegistrationForm values={VALUES} onChange={vi.fn()} onSubmit={vi.fn()} ticketOptions={TICKETS} errorCategory="network" onRetry={onRetry} />);
    expect(screen.getByLabelText("Name")).toHaveValue("Ana");
    expect(screen.getByRole("alert")).toHaveTextContent(/could not reach the server/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("exposes a section hierarchy and field errors", () => {
    render(<RegistrationForm values={VALUES} onChange={vi.fn()} onSubmit={vi.fn()} ticketOptions={TICKETS} errors={{ attendee: { name: "Name is required" } }} />);
    expect(screen.getByRole("heading", { level: 2, name: "Your details" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Tickets" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Name is required");
  });

  it("disables interaction when told to", () => {
    render(<RegistrationForm values={VALUES} onChange={vi.fn()} onSubmit={vi.fn()} ticketOptions={TICKETS} disabled />);
    expect(screen.getByRole("button", { name: "Register" })).toBeDisabled();
    expect(screen.getByLabelText("Name")).toBeDisabled();
  });
});
