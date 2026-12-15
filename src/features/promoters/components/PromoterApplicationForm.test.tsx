import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterApplicationForm } from "./PromoterApplicationForm";

const FIELDS = [
  { name: "name", label: "Your name", required: true },
  { name: "email", label: "Email", type: "email" as const, required: true, help: "We reply here" },
  { name: "city", label: "City", type: "select" as const, options: [{ value: "nyc", label: "New York" }] },
  { name: "why", label: "Why do you want to promote?", type: "textarea" as const },
];
const ACKS = [{ id: "terms", text: "I agree to the promoter terms" }];

describe("PromoterApplicationForm", () => {
  it("renders only the approved fields with their help", () => {
    render(<PromoterApplicationForm fields={FIELDS} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText(/Your name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/)).toHaveAccessibleDescription("We reply here");
    expect(screen.getByLabelText("City").tagName).toBe("SELECT");
    expect(screen.getByLabelText("Why do you want to promote?").tagName).toBe("TEXTAREA");
    expect(screen.getAllByRole("textbox").length + screen.getAllByRole("combobox").length).toBe(4);
  });

  it("validates required fields and acknowledgements before submitting", () => {
    const onSubmit = vi.fn();
    render(<PromoterApplicationForm fields={FIELDS} acknowledgements={ACKS} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
    expect(screen.getByLabelText(/Your name/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("uses a supplied validator", () => {
    const onSubmit = vi.fn();
    render(<PromoterApplicationForm fields={FIELDS} onSubmit={onSubmit} validate={() => ({ email: "Use your main inbox" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
    expect(screen.getByText("Use your main inbox")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("delegates submission to the parent callback with the values", () => {
    const onSubmit = vi.fn();
    render(<PromoterApplicationForm fields={FIELDS} acknowledgements={ACKS} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "ana@example.com" } });
    fireEvent.click(screen.getByLabelText(ACKS[0].text));
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "Ana", email: "ana@example.com" }, ["terms"]);
  });

  it("shows the review notice when supplied", () => {
    render(<PromoterApplicationForm fields={FIELDS} reviewNotice="Applications are reviewed before approval." onSubmit={vi.fn()} />);
    expect(screen.getByText("Applications are reviewed before approval.")).toBeInTheDocument();
  });

  it("reflects submitting, failed and success states", () => {
    const { rerender } = render(<PromoterApplicationForm fields={FIELDS} onSubmit={vi.fn()} state="submitting" />);
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    expect(screen.getByLabelText(/Your name/)).toBeDisabled();
    rerender(<PromoterApplicationForm fields={FIELDS} onSubmit={vi.fn()} state="failed" errorMessage="Email rejected" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Email rejected");
    rerender(<PromoterApplicationForm fields={FIELDS} onSubmit={vi.fn()} state="success" />);
    expect(screen.getByRole("status")).toHaveTextContent("Application received");
  });
});
