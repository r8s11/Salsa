import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AttendeeDetailsForm } from "./AttendeeDetailsForm";

describe("AttendeeDetailsForm", () => {
  it("collects name and email for a guest with privacy text", () => {
    const onChange = vi.fn();
    render(<AttendeeDetailsForm value={{ name: "", email: "" }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ana" } });
    expect(onChange).toHaveBeenCalledWith({ name: "Ana", email: "" });
    expect(screen.getByText(/No account needed/)).toBeInTheDocument();
  });

  it("prefills and locks the email in account mode", () => {
    render(<AttendeeDetailsForm mode="account" accountEmail="ana@example.com" value={{ name: "Ana", email: "" }} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Email")).toHaveValue("ana@example.com");
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly");
    expect(screen.getByText(/registering as ana@example.com/)).toBeInTheDocument();
  });

  it("lets an account holder type an email when none is known", () => {
    render(<AttendeeDetailsForm mode="account" value={{ name: "", email: "" }} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("readonly");
  });

  it("announces field errors accessibly", () => {
    render(<AttendeeDetailsForm value={{ name: "", email: "bad" }} onChange={vi.fn()} errors={{ name: "Name is required", email: "Enter a valid email" }} />);
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Name is required");
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("disables both fields when told to", () => {
    render(<AttendeeDetailsForm value={{ name: "A", email: "a@b.co" }} onChange={vi.fn()} disabled />);
    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(screen.getByLabelText("Email")).toBeDisabled();
  });
});
