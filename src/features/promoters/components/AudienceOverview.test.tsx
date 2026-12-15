import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AudienceOverview } from "./AudienceOverview";

const METRICS = [
  { key: "contacts", label: "Contacts", value: "1,540", definition: "Everyone who ever shared a detail with you" },
  { key: "email", label: "Opted-in email", value: "820", definition: "People who agreed to email" },
  { key: "sms", label: "Opted-in SMS", value: "310", definition: "People who agreed to texts" },
  { key: "returning", label: "Returning attendees", value: "260" },
  { key: "recent", label: "Added recently", value: "42" },
];

describe("AudienceOverview", () => {
  it("shows the supplied metrics, period and definitions", () => {
    render(<AudienceOverview metrics={METRICS} period="November 2026" />);
    expect(screen.getByText("Period: November 2026")).toBeInTheDocument();
    for (const m of METRICS) expect(screen.getByText(m.label)).toBeInTheDocument();
    expect(screen.getByText("Everyone who ever shared a detail with you")).toBeInTheDocument();
  });

  it("keeps contact count distinct from the marketing-consented audience", () => {
    render(<AudienceOverview metrics={METRICS} />);
    const contacts = screen.getByText("Contacts").closest("div")!;
    const email = screen.getByText("Opted-in email").closest("div")!;
    expect(contacts).toHaveTextContent("1,540");
    expect(email).toHaveTextContent("820");
    expect(contacts).not.toHaveTextContent("820");
    expect(screen.getByText(/attending an event does not opt someone in/)).toBeInTheDocument();
  });

  it("never sums or derives a consented total", () => {
    render(<AudienceOverview metrics={METRICS} />);
    expect(screen.queryByText("1,130")).not.toBeInTheDocument();
    expect(screen.queryByText(/total audience/i)).not.toBeInTheDocument();
  });

  it("renders navigation slots only when the parent supplies them", () => {
    const { rerender } = render(<AudienceOverview metrics={METRICS} />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    rerender(<AudienceOverview metrics={METRICS} nav={<><a href="/contacts">Contacts</a><a href="/segments">Segments</a><a href="/tags">Tags</a><a href="/imports">Imports</a></>} />);
    const nav = screen.getByRole("navigation", { name: "Audience sections" });
    expect(within(nav).getAllByRole("link")).toHaveLength(4);
  });

  it("has an empty state", () => {
    render(<AudienceOverview metrics={[]} />);
    expect(screen.getByText("No audience figures were supplied.")).toBeInTheDocument();
  });
});
