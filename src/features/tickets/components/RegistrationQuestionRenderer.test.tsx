import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationQuestionRenderer } from "./RegistrationQuestionRenderer";

const QUESTIONS = [
  { id: "q1", text: "How did you hear?", type: "short_text" },
  { id: "q2", text: "Anything else?", type: "long_text", helpText: "Optional" },
  { id: "q3", text: "First time?", type: "boolean", required: true },
  { id: "q4", text: "Dance preference", type: "dance_preference", options: ["Lead", "Follow"] as const },
];

describe("RegistrationQuestionRenderer", () => {
  it("renders different configured question sets with shared fields", () => {
    const { rerender } = render(<RegistrationQuestionRenderer questions={QUESTIONS.slice(0, 2)} answers={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText("How did you hear?")).toBeInTheDocument();
    expect(screen.queryByLabelText("First time?")).not.toBeInTheDocument();
    rerender(<RegistrationQuestionRenderer questions={QUESTIONS} answers={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/First time\?/)).toBeInTheDocument();
    expect(screen.getByText("Dance preference (optional)")).toBeInTheDocument();
  });

  it("keeps answers tied to stable question ids", () => {
    const onChange = vi.fn();
    render(<RegistrationQuestionRenderer questions={QUESTIONS} answers={{ q1: "A friend", q2: "Kept" }} onChange={onChange} />);
    expect(screen.getByLabelText("How did you hear?")).toHaveValue("A friend");
    fireEvent.change(screen.getByLabelText("Anything else?"), { target: { value: "Kept too" } });
    expect(onChange).toHaveBeenCalledWith("q2", "Kept too");
  });

  it("passes supplied validation and required markers through", () => {
    render(<RegistrationQuestionRenderer questions={QUESTIONS} answers={{}} errors={{ q3: "Please answer" }} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/First time\?/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Please answer");
  });

  it("fails safely for an unrecognized type", () => {
    render(<RegistrationQuestionRenderer questions={[{ id: "x", text: "Pick one", type: "multi_choice" }]} answers={{}} onChange={vi.fn()} />);
    expect(screen.getByText(/not supported here/)).toBeInTheDocument();
    expect(screen.getByText("Pick one")).toBeInTheDocument();
  });

  it("shows an empty state and can be disabled", () => {
    const { rerender } = render(<RegistrationQuestionRenderer questions={[]} answers={{}} onChange={vi.fn()} />);
    expect(screen.getByText("No extra questions for this event.")).toBeInTheDocument();
    rerender(<RegistrationQuestionRenderer questions={QUESTIONS} answers={{}} onChange={vi.fn()} disabled />);
    expect(screen.getByLabelText("How did you hear?")).toBeDisabled();
  });
});
