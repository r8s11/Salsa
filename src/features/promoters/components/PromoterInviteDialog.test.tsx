import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterInviteDialog } from "./PromoterInviteDialog";

describe("PromoterInviteDialog", () => {
  it("renders nothing when closed", () => {
    render(<PromoterInviteDialog open={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is a labelled modal dialog", () => {
    render(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Invite a promoter" })).toHaveAttribute("aria-modal", "true");
  });

  it("validates the recipient before submitting", () => {
    const onSubmit = vi.fn();
    render(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the promoter's email.");
    fireEvent.change(screen.getByLabelText("Promoter email"), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("uses a supplied validator when given", () => {
    const onSubmit = vi.fn();
    render(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={onSubmit} validateRecipient={() => "Already invited"} />);
    fireEvent.change(screen.getByLabelText("Promoter email"), { target: { value: "ana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Already invited");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the recipient and scope through the callback only", () => {
    const onSubmit = vi.fn();
    render(
      <PromoterInviteDialog
        open
        onClose={vi.fn()}
        onSubmit={onSubmit}
        scopes={[{ value: "downtown", label: "Downtown program" }, { value: "noche", label: "Noche event" }]}
      />
    );
    fireEvent.change(screen.getByLabelText("Promoter email"), { target: { value: " ana@example.com " } });
    fireEvent.change(screen.getByLabelText("Scope"), { target: { value: "noche" } });
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(onSubmit).toHaveBeenCalledWith({ recipient: "ana@example.com", scope: "noche" });
  });

  it("shows supplied terms without implying an outcome", () => {
    render(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={vi.fn()} terms={{ roleSummary: "Promoter for Downtown events", commissionNote: "Commission per the agreement" }} />);
    expect(screen.getByRole("region", { name: "Invitation terms" })).toHaveTextContent("Promoter for Downtown events");
    expect(screen.queryByText(/sent/i)).not.toBeInTheDocument();
  });

  it("reflects submitting, sent and failed states", () => {
    const { rerender } = render(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={vi.fn()} state="submitting" />);
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    rerender(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={vi.fn()} state="failed" errorMessage="Address rejected" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Address rejected");
    rerender(<PromoterInviteDialog open onClose={vi.fn()} onSubmit={vi.fn()} state="sent" />);
    expect(screen.getByRole("status")).toHaveTextContent(/Invitation sent/);
  });

  it("closes on Escape and on cancel", () => {
    const onClose = vi.fn();
    render(<PromoterInviteDialog open onClose={onClose} onSubmit={vi.fn()} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
