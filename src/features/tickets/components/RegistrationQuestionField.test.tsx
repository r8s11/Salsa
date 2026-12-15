import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationQuestionField } from "./RegistrationQuestionField";

describe("RegistrationQuestionField", () => {
  it("renders a short text answer with its label and help", () => {
    const onChange = vi.fn();
    render(<RegistrationQuestionField question="How did you hear?" helpText="Optional" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/How did you hear/), { target: { value: "A friend" } });
    expect(onChange).toHaveBeenCalledWith("A friend");
    expect(screen.getByLabelText(/How did you hear/)).toHaveAccessibleDescription("Optional");
  });

  it("renders a long text answer as a textarea", () => {
    render(<RegistrationQuestionField question="Notes" type="long_text" value="hi" onChange={vi.fn()} />);
    expect(screen.getByLabelText("Notes").tagName).toBe("TEXTAREA");
  });

  it("renders a boolean answer as a checkbox", () => {
    const onChange = vi.fn();
    render(<RegistrationQuestionField question="First time?" type="boolean" value="false" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("First time?"));
    expect(onChange).toHaveBeenCalledWith("true");
  });

  it("marks a required question and announces an error", () => {
    render(<RegistrationQuestionField question="Name on ticket" required error="Please answer" value="" onChange={vi.fn()} />);
    expect(screen.getByText(/\(required\)/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Name on ticket/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Please answer");
  });

  it("keeps the value while an error is shown", () => {
    render(<RegistrationQuestionField question="Name" value="Kept" error="Too short" onChange={vi.fn()} />);
    expect(screen.getByLabelText("Name")).toHaveValue("Kept");
  });

  it("fails gracefully on an unsupported type", () => {
    render(<RegistrationQuestionField question="Pick one" type="single_choice" value="" onChange={vi.fn()} />);
    expect(screen.getByText(/not supported here/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("disables the control when told to", () => {
    render(<RegistrationQuestionField question="Notes" disabled value="" onChange={vi.fn()} />);
    expect(screen.getByLabelText("Notes")).toBeDisabled();
  });
});
