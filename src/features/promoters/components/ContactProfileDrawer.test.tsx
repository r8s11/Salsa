import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ContactProfileDrawer } from "./ContactProfileDrawer";

const CONTACT = {
  displayName: "Ana",
  details: [{ label: "Email", value: "ana@example.com" }],
  source: "Import",
  tags: ["vip"],
  eventInteractions: [{ label: "Friday Social", value: "Attended 2026-11-20" }],
  consent: [{ channel: "Email", state: "Opted in" }],
};

describe("ContactProfileDrawer", () => {
  it("shows the permitted profile, history and consent", () => {
    render(<ContactProfileDrawer open onClose={vi.fn()} contact={CONTACT} />);
    const dialog = screen.getByRole("dialog", { name: "Contact" });
    expect(dialog).toHaveTextContent("ana@example.com");
    expect(dialog).toHaveTextContent("Source: Import");
    expect(dialog).toHaveTextContent("Tags: vip");
    expect(screen.getByRole("region", { name: "Event history" })).toHaveTextContent("Friday Social");
    expect(screen.getByRole("region", { name: "Marketing consent" })).toHaveTextContent("Email: Opted in");
  });

  it("never infers marketing permission from attendance", () => {
    render(<ContactProfileDrawer open onClose={vi.fn()} contact={{ displayName: "Beto", eventInteractions: [{ label: "Bachata Night", value: "Attended" }] }} />);
    const consent = screen.getByRole("region", { name: "Marketing consent" });
    expect(consent).toHaveTextContent("Do not assume they agreed.");
    expect(consent).not.toHaveTextContent(/opted in|yes/i);
  });

  it("shows only the reason when restricted", () => {
    render(<ContactProfileDrawer open onClose={vi.fn()} contact={CONTACT} restricted />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("You do not have access to this contact.");
    expect(dialog).not.toHaveTextContent("ana@example.com");
  });

  it("supports loading, error and missing states", () => {
    const { rerender } = render(<ContactProfileDrawer open onClose={vi.fn()} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading contact…");
    rerender(<ContactProfileDrawer open onClose={vi.fn()} error="Could not load contact" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load contact");
    rerender(<ContactProfileDrawer open onClose={vi.fn()} missing />);
    expect(screen.getByText("This contact is no longer available.")).toBeInTheDocument();
  });

  it("renders permitted action slots and closes with Escape", () => {
    const onClose = vi.fn();
    render(<ContactProfileDrawer open onClose={onClose} contact={CONTACT} actions={<button type="button">Add tag</button>} />);
    expect(screen.getByRole("button", { name: "Add tag" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
