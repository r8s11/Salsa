import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { AudienceFilters } from "./AudienceFilters";
import { activeAudienceFilters } from "./activeAudienceFilters";

const DIMENSIONS = [
  { key: "tags", label: "Tags", options: [{ value: "vip", label: "VIP" }, { value: "nyc", label: "New York" }] },
  { key: "consent", label: "Consent", options: [{ value: "email", label: "Email", consentNote: "agreed to email" }, { value: "none", label: "No consent on file" }] },
  { key: "source", label: "Source", options: [{ value: "import", label: "Import" }] },
];

function Harness({ onChange = vi.fn(), compact = false }: { onChange?: (v: Record<string, string[]>) => void; compact?: boolean }) {
  const [values, setValues] = useState<Record<string, string[]>>({});
  return <AudienceFilters dimensions={DIMENSIONS} values={values} compact={compact} onChange={(next) => { setValues(next); onChange(next); }} />;
}

describe("AudienceFilters", () => {
  it("renders only the supplied dimensions and options", () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Tags" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Consent" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Channel" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(5);
  });

  it("multi-selects within a dimension and reports the values", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("VIP"));
    expect(onChange).toHaveBeenLastCalledWith({ tags: ["vip"] });
    fireEvent.click(screen.getByLabelText("New York"));
    expect(onChange).toHaveBeenLastCalledWith({ tags: ["vip", "nyc"] });
    fireEvent.click(screen.getByLabelText("VIP"));
    expect(onChange).toHaveBeenLastCalledWith({ tags: ["nyc"] });
  });

  it("lists active filters and clears one or all", () => {
    render(<Harness />);
    expect(screen.getByText("No filters applied")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("VIP"));
    fireEvent.click(screen.getByLabelText(/^Email/));
    expect(screen.getByText("2 filters applied")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Tags filter VIP" }));
    expect(screen.getByText("1 filter applied")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByText("No filters applied")).toBeInTheDocument();
  });

  it("makes consent filters explicit and never grants consent", () => {
    render(<Harness />);
    expect(screen.getByText(/does not give anyone consent/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/).parentElement).toHaveTextContent("agreed to email");
    fireEvent.click(screen.getByLabelText(/^Email/));
    expect(screen.getByText("Consent: Email")).toBeInTheDocument();
    expect(screen.queryByText(/campaign recipient/i)).not.toBeInTheDocument();
  });

  it("folds into a drawer when compact", () => {
    render(<Harness compact />);
    const summary = screen.getByText("Filters", { selector: "summary" });
    expect(summary.closest("details")).toContainElement(screen.getByRole("group", { name: "Tags" }));
  });

  it("exposes active filter pairs from a plain function", () => {
    expect(activeAudienceFilters(DIMENSIONS, { tags: ["vip", "nyc"], source: ["import"] })).toHaveLength(3);
    expect(activeAudienceFilters(DIMENSIONS, {})).toHaveLength(0);
  });
});
