import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterDirectory } from "./PromoterDirectory";

const PEOPLE = [
  { id: "1", name: "Zoe", relationshipStatus: "Active", eventCount: 2, eventNames: ["Noche", "Matinee"] },
  { id: "2", name: "Ana", relationshipStatus: "Invited", eventCount: 0 },
];

describe("PromoterDirectory", () => {
  it("renders supplied records with permitted fields", () => {
    render(<PromoterDirectory promoters={PEOPLE} />);
    const table = () => screen.getByRole("table");
    expect(table()).toHaveTextContent("Zoe");
    expect(table()).toHaveTextContent("Invited");
    expect(screen.getByTitle("Noche, Matinee")).toHaveTextContent("2");
  });

  it("searches and filters locally without fetching", () => {
    render(<PromoterDirectory promoters={PEOPLE} searchable relationships={["Active", "Invited"]} />);
    fireEvent.change(screen.getByLabelText("Search promoters"), { target: { value: "an" } });
    expect(screen.getByRole("table")).toHaveTextContent("Ana");
    expect(screen.getByRole("table")).not.toHaveTextContent("Zoe");
    fireEvent.change(screen.getByLabelText("Search promoters"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Relationship"), { target: { value: "Active" } });
    expect(screen.getByRole("table")).toHaveTextContent("Zoe");
    expect(screen.getByRole("table")).not.toHaveTextContent("Ana");
  });

  it("sorts by name through the toggle", () => {
    render(<PromoterDirectory promoters={PEOPLE} searchable />);
    const names = () => screen.getAllByRole("row").slice(1).map((r) => r.textContent);
    expect(names()[0]).toContain("Ana");
    fireEvent.click(screen.getByRole("button", { name: /Sort by name/ }));
    expect(names()[0]).toContain("Zoe");
  });

  it("distinguishes empty from no match", () => {
    const { rerender } = render(<PromoterDirectory promoters={[]} />);
    expect(screen.getByText("No promoters yet.")).toBeInTheDocument();
    rerender(<PromoterDirectory promoters={PEOPLE} searchable />);
    fireEvent.change(screen.getByLabelText("Search promoters"), { target: { value: "zzz" } });
    expect(screen.getByText("No promoters match your search.")).toBeInTheDocument();
  });

  it("has loading and error states", () => {
    const { rerender } = render(<PromoterDirectory promoters={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading promoters…");
    rerender(<PromoterDirectory promoters={[]} error="Could not load" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
  });

  it("adds row actions and pagination from the parent", () => {
    const onPageChange = vi.fn();
    const onAction = vi.fn();
    render(<PromoterDirectory promoters={PEOPLE} onRowAction={() => [{ label: "Assign", onAction }]} page={{ page: 1, pageCount: 2, onPageChange }} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Assign" })[0]);
    expect(onAction).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("offers a mobile card list beside the table", () => {
    render(<PromoterDirectory promoters={PEOPLE} />);
    const cards = screen.getByRole("list", { name: "Promoter cards" });
    expect(cards.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});
