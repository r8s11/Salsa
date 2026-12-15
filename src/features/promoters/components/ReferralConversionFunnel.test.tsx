import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ReferralConversionFunnel } from "./ReferralConversionFunnel";

const STAGES = [
  { id: "click", label: "Link clicked", count: "1,204", conversion: "100%" },
  { id: "register", label: "Registered", count: "310", conversion: "26%" },
  { id: "ticket", label: "Bought a ticket", count: "0" },
];

describe("ReferralConversionFunnel", () => {
  it("renders supplied stages, counts and only supplied conversions", () => {
    render(<ReferralConversionFunnel stages={STAGES} period="November 2026" scope="Instagram links" />);
    const list = screen.getByRole("list", { name: "Funnel stages" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getByText("26% from the previous stage")).toBeInTheDocument();
    expect(within(list).getByText("0")).toBeInTheDocument();
    expect(within(list).getAllByText(/from the previous stage/)).toHaveLength(2);
    const ticket = within(list).getAllByRole("listitem")[2];
    expect(ticket.textContent).not.toMatch(/from the previous stage/);
  });

  it("identifies the period and source scope", () => {
    render(<ReferralConversionFunnel stages={STAGES} period="November 2026" scope="Instagram links" />);
    expect(screen.getByText("Period: November 2026")).toBeInTheDocument();
    expect(screen.getByText("Scope: Instagram links")).toBeInTheDocument();
  });

  it("never manufactures a percentage for a stage without one", () => {
    render(<ReferralConversionFunnel stages={STAGES} />);
    const table = screen.getByRole("table", { name: /as supplied/ });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(within(rows[2]).getAllByRole("cell")[1]).toHaveTextContent("Not supplied");
    expect(rows[2].textContent).not.toMatch(/\d+%/);
  });

  it("provides a table alternative matching the visual stages", () => {
    render(<ReferralConversionFunnel stages={STAGES} />);
    const table = screen.getByRole("table", { name: /as supplied/ });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getByRole("rowheader", { name: "Registered" })).toBeInTheDocument();
  });

  it("supports missing stages and zero values honestly", () => {
    render(<ReferralConversionFunnel stages={[{ id: "ticket", label: "Bought a ticket", count: "0" }]} />);
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
    expect(screen.getByRole("list", { name: "Funnel stages" }).children).toHaveLength(1);
    expect(screen.queryByText("Registered")).not.toBeInTheDocument();
  });

  it("has an empty state", () => {
    render(<ReferralConversionFunnel stages={[]} />);
    expect(screen.getByText("No funnel stages were supplied.")).toBeInTheDocument();
  });
});
