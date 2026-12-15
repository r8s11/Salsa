import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ReferralCodeManager } from "./ReferralCodeManager";

const CODES = [
  { code: "ANA10", eventName: "Friday Social", promoterName: "Ana", status: "Active", uses: { used: 4, limit: 20 } },
  { code: "OLD5", problem: "expired" as const, expiresAt: "2026-01-01T00:00:00Z" },
];

describe("ReferralCodeManager", () => {
  it("shows supplied codes with usage and status, without calculating anything", () => {
    render(<ReferralCodeManager codes={CODES} />);
    expect(screen.getByRole("rowheader", { name: "ANA10" })).toBeInTheDocument();
    expect(screen.getByText("Friday Social · Ana")).toBeInTheDocument();
    expect(screen.getByText("4 of 20 used")).toBeInTheDocument();
    expect(screen.getByText(/This code has expired/)).toBeInTheDocument();
    expect(screen.getByText(/Expires 2026-01-01/)).toBeInTheDocument();
    expect(screen.getByText("Usage not reported")).toBeInTheDocument();
  });

  it("presents the parent's problem states instead of validating locally", () => {
    render(<ReferralCodeManager codes={[{ code: "DUP", problem: "duplicate" }, { code: "BAD", problem: "invalid" }, { code: "GONE", problem: "unavailable" }]} />);
    expect(screen.getByText(/Another code already uses this value/)).toBeInTheDocument();
    expect(screen.getByText(/This code is not valid/)).toBeInTheDocument();
    expect(screen.getByText(/cannot be used right now/)).toBeInTheDocument();
  });

  it("offers create only when allowed and sends the intent up", () => {
    const onCreate = vi.fn();
    const { rerender } = render(<ReferralCodeManager codes={[]} onCreate={onCreate} />);
    expect(screen.queryByLabelText("New code")).not.toBeInTheDocument();
    rerender(<ReferralCodeManager codes={[]} canCreate onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("New code"), { target: { value: " SP10 " } });
    fireEvent.click(screen.getByRole("button", { name: "Create code" }));
    expect(onCreate).toHaveBeenCalledWith("SP10");
  });

  it("confirms disable and delete before calling back", () => {
    const onDisable = vi.fn();
    const onDelete = vi.fn();
    render(<ReferralCodeManager codes={[CODES[0]]} canDisable canDelete onDisable={onDisable} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Disable" }));
    expect(onDisable).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Disable code ANA10?");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(onDelete).toHaveBeenCalledWith("ANA10");
  });

  it("shows no management actions without permission", () => {
    render(<ReferralCodeManager codes={[CODES[0]]} onDisable={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Disable" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });
});
