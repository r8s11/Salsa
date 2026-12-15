import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { AttributionFilters } from "./AttributionFilters";
import { activeFilters } from "./activeFilters";

const DIMENSIONS = [
  { key: "event", label: "Event", options: [{ value: "e1", label: "Friday Social" }] },
  { key: "source", label: "Source", options: [{ value: "promoter", label: "Promoter" }] },
  { key: "from", label: "From", options: [], kind: "date-range" as const },
];

function Harness({ onChange = vi.fn(), compact = false }: { onChange?: (v: Record<string, string>) => void; compact?: boolean }) {
  const [values, setValues] = useState<Record<string, string>>({});
  return (
    <AttributionFilters
      dimensions={DIMENSIONS}
      values={values}
      compact={compact}
      onChange={(next) => {
        setValues(next);
        onChange(next);
      }}
    />
  );
}

describe("AttributionFilters", () => {
  it("renders only the supplied dimensions", () => {
    render(<Harness />);
    expect(screen.getByLabelText("Event")).toBeInTheDocument();
    expect(screen.getByLabelText("Source")).toBeInTheDocument();
    expect(screen.getByLabelText("From")).toHaveAttribute("type", "date");
    expect(screen.queryByLabelText("Campaign")).not.toBeInTheDocument();
  });

  it("exposes selected values through the change callback", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Event"), { target: { value: "e1" } });
    expect(onChange).toHaveBeenCalledWith({ event: "e1" });
  });

  it("shows active-filter indicators and clears one or all", () => {
    render(<Harness />);
    expect(screen.getByText("No filters applied")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Event"), { target: { value: "e1" } });
    fireEvent.change(screen.getByLabelText("Source"), { target: { value: "promoter" } });
    expect(screen.getByText("2 filters applied")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Active filters" });
    expect(list.children).toHaveLength(2);
    expect(screen.getByText(/Event: Friday Social/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Event filter" }));
    expect(screen.getByText("1 filter applied")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByText("No filters applied")).toBeInTheDocument();
  });

  it("wraps the controls in a drawer when compact", () => {
    render(<Harness compact />);
    expect(screen.getByText("Filters", { selector: "summary" })).toBeInTheDocument();
    expect(screen.getByText("Filters", { selector: "summary" }).closest("details")).toContainElement(screen.getByLabelText("Event"));
  });

  it("reports which dimensions are active from a plain function", () => {
    expect(activeFilters(DIMENSIONS, { event: "e1", source: "" })).toHaveLength(1);
    expect(activeFilters(DIMENSIONS, {})).toHaveLength(0);
  });
});
