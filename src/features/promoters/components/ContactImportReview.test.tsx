import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ContactImportReview } from "./ContactImportReview";

const ROWS = [
  {
    id: "1",
    fields: { Name: "Ana Ruiz", Email: "ana@example.com" },
    status: "valid" as const,
    consent: { email: { state: "opted_in", source: "signup form", date: "2026-11-01" } },
  },
  {
    id: "2",
    fields: { Name: "Beto Paz", Email: "beto@example.com" },
    status: "duplicate" as const,
    duplicateOf: "Beto Paz (existing contact)",
  },
  {
    id: "3",
    fields: { Name: "", Email: "not-a-phone" },
    status: "invalid" as const,
    issues: { Email: ["Does not look like an email address"], Name: ["Required"] },
  },
];

describe("ContactImportReview", () => {
  it("shows the file summary, column mapping, and per-row outcomes without computing counts", () => {
    render(
      <ContactImportReview
        summary={{ fileName: "contacts.csv", valid: 120, duplicates: 4, invalid: 2 }}
        mappings={[{ sourceColumn: "full_name", targetField: "Name" }, { sourceColumn: "notes", targetField: null }]}
        rows={ROWS}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText(/File: contacts\.csv/)).toBeDefined();
    expect(screen.getByText(/Valid rows: 120/)).toBeDefined();
    expect(screen.getByText(/Duplicate candidates: 4/)).toBeDefined();
    expect(screen.getByText(/Invalid rows: 2/)).toBeDefined();
    expect(screen.queryByText(/Skipped rows/)).toBeNull();
    expect(screen.getByText("full_name → Name")).toBeDefined();
    expect(screen.getByText("notes → Not mapped")).toBeDefined();
    expect(screen.getByText("Duplicate candidate of Beto Paz (existing contact)")).toBeDefined();
    expect(screen.getByText("Email: Does not look like an email address")).toBeDefined();
    expect(screen.getByText("Not set")).toBeDefined();
  });

  it("highlights consent only when the parent allows it", () => {
    const { rerender } = render(
      <ContactImportReview rows={ROWS} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.queryByText(/Opted in/)).toBeNull();
    rerender(
      <ContactImportReview rows={ROWS} canViewConsent onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByText(/Email: Opted in · from signup form/)).toBeDefined();
    expect(screen.getAllByText("Consent not known").length).toBeGreaterThan(0);
  });

  it("fires confirm and cancel callbacks and honours busy", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
      <ContactImportReview rows={ROWS} onConfirm={onConfirm} onCancel={onCancel} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Import contacts" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel import" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();

    rerender(<ContactImportReview rows={ROWS} onConfirm={onConfirm} onCancel={onCancel} busy />);
    expect(screen.getByRole("button", { name: "Import contacts" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Cancel import" })).toHaveProperty("disabled", true);
  });

  it("shows loading, error, and empty states", () => {
    const { rerender } = render(
      <ContactImportReview rows={[]} loading onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByRole("status").textContent).toContain("Preparing import preview");
    rerender(<ContactImportReview rows={[]} error="file too large" onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("file too large");
    rerender(<ContactImportReview rows={[]} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText("No contact rows to review.")).toBeDefined();
  });
});
