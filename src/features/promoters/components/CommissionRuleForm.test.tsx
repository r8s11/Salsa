import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CommissionRuleForm } from "./CommissionRuleForm";

const FIELDS = [
  { name: "name", label: "Rule name", kind: "text" as const, required: true },
  { name: "kind", label: "Commission type", kind: "select" as const, required: true, options: [{ value: "percent", label: "Percentage" }, { value: "fixed", label: "Fixed amount" }] },
  { name: "rate", label: "Rate", kind: "percent" as const, help: "Whole number, e.g. 10" },
  { name: "from", label: "Starts", kind: "date" as const },
  { name: "notes", label: "Description", kind: "textarea" as const },
];

describe("CommissionRuleForm", () => {
  it("renders only the contract fields with their input kinds", () => {
    render(<CommissionRuleForm fields={FIELDS} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText(/Rule name/)).toHaveAttribute("type", "text");
    expect(screen.getByLabelText(/Rate/)).toHaveAttribute("type", "number");
    expect(screen.getByLabelText("Starts")).toHaveAttribute("type", "date");
    expect(screen.getByLabelText("Description").tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText(/Commission type/).tagName).toBe("SELECT");
    expect(screen.queryByLabelText("Scope")).not.toBeInTheDocument();
  });

  it("validates required fields and shows parent errors", () => {
    const onSubmit = vi.fn();
    render(<CommissionRuleForm fields={FIELDS} onSubmit={onSubmit} errors={{ rate: "Must be 50 or less" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Review terms" }));
    expect(screen.getByLabelText(/Rule name/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    expect(screen.getByText("Must be 50 or less")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the terms for review before calling back", () => {
    const onSubmit = vi.fn();
    render(<CommissionRuleForm fields={FIELDS} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Rule name/), { target: { value: "December promo" } });
    fireEvent.change(screen.getByLabelText(/Commission type/), { target: { value: "percent" } });
    fireEvent.change(screen.getByLabelText(/Rate/), { target: { value: "12.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Review terms" }));
    const review = screen.getByRole("region", { name: "Review rule terms" });
    expect(review).toHaveTextContent("December promo");
    expect(review).toHaveTextContent("Percentage");
    expect(review).toHaveTextContent("12.5");
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Create rule" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "December promo", kind: "percent", rate: "12.5" });
  });

  it("supports edit mode with initial values and a save label", () => {
    const onSubmit = vi.fn();
    render(<CommissionRuleForm fields={FIELDS} initialValues={{ name: "Existing", kind: "fixed" }} mode="edit" onSubmit={onSubmit} />);
    expect(screen.getByLabelText(/Rule name/)).toHaveValue("Existing");
    fireEvent.click(screen.getByRole("button", { name: "Review terms" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "Existing", kind: "fixed" });
  });

  it("tracks unsaved changes", () => {
    render(<CommissionRuleForm fields={FIELDS} onSubmit={vi.fn()} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Rule name/), { target: { value: "x" } });
    expect(screen.getByRole("status")).toHaveTextContent("You have unsaved changes.");
  });

  it("locks controls while disabled or submitting", () => {
    const { rerender } = render(<CommissionRuleForm fields={FIELDS} onSubmit={vi.fn()} disabled />);
    expect(screen.getByLabelText(/Rule name/)).toBeDisabled();
    rerender(<CommissionRuleForm fields={FIELDS} onSubmit={vi.fn()} submitting />);
    fireEvent.change(screen.getByLabelText(/Rule name/), { target: { value: "x" } });
    expect(screen.getByRole("button", { name: "Review terms" })).toBeDisabled();
  });

  it("does no commission math", () => {
    render(<CommissionRuleForm fields={FIELDS} onSubmit={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Rate/), { target: { value: "10" } });
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/total/)).not.toBeInTheDocument();
  });
});
