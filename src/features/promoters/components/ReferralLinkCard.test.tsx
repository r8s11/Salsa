import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ReferralLinkCard } from "./ReferralLinkCard";

const LONG = "https://salsasegura.com/r/" + "a".repeat(120);

describe("ReferralLinkCard", () => {
  it("shows the supplied link details and only what is supplied", () => {
    render(
      <ReferralLinkCard
        url={LONG}
        promoterName="Ana"
        campaignName="December"
        eventName="Friday Social"
        status="Active"
        createdAt="2026-12-01T10:00:00Z"
        expiresAt="2027-01-01T00:00:00Z"
      />,
    );
    expect(screen.getByText(LONG)).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("December")).toBeInTheDocument();
    expect(screen.getByText("Friday Social")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("2026-12-01")).toBeInTheDocument();
    expect(screen.getByText("2027-01-01")).toBeInTheDocument();
  });

  it("does not invent a status, date or expiry", () => {
    render(<ReferralLinkCard url={LONG} />);
    expect(screen.queryByText("Status")).not.toBeInTheDocument();
    expect(screen.queryByText("Expires")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("wraps a long URL instead of forcing the layout wide", () => {
    render(<ReferralLinkCard url={LONG} />);
    expect(screen.getByText(LONG)).toHaveStyle({ overflowWrap: "anywhere", wordBreak: "break-word" });
  });

  it("offers only the actions the permissions allow", () => {
    const onEdit = vi.fn();
    render(<ReferralLinkCard url={LONG} permissions={{ open: true, edit: true }} onEdit={onEdit} />);
    expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute("href", LONG);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Disable" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy" })).not.toBeInTheDocument();
  });

  it("confirms a copy only after the host reports success", async () => {
    const onCopy = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<ReferralLinkCard url={LONG} permissions={{ copy: true }} onCopy={onCopy} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(onCopy).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Copied");
  });

  it("hides management actions and marks the link disabled when disabled", () => {
    render(<ReferralLinkCard url={LONG} status="Active" disabled permissions={{ open: true, edit: true, disable: true }} onEdit={vi.fn()} onDisable={vi.fn()} />);
    expect(screen.getByText("Disabled")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disable" })).not.toBeInTheDocument();
  });
});
