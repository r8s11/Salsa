import { render, screen, fireEvent, within } from "@testing-library/react";
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { SegmentRuleEditor, type SegmentRule } from "./SegmentRuleEditor";

const ATTRIBUTES = [
  { key: "tag", label: "Tag", operators: ["is", "is not"], valueKind: "choice" as const, options: [{ value: "vip", label: "VIP" }, { value: "nyc", label: "New York" }], description: "Labels you put on a contact" },
  { key: "last_seen", label: "Last seen", operators: ["before", "after"], valueKind: "date" as const },
  { key: "source", label: "Source", operators: ["is"], valueKind: "text" as const },
];

function Harness({ initial, onChange = vi.fn(), allowMatchMode }: { initial?: Partial<SegmentRule>; onChange?: (r: SegmentRule) => void; allowMatchMode?: boolean }) {
  const [rule, setRule] = useState<SegmentRule>({ id: "g1", match: "all", conditions: [{ id: "c1", attribute: "", operator: "", value: "" }], ...initial });
  return <SegmentRuleEditor attributes={ATTRIBUTES} rule={rule} allowMatchMode={allowMatchMode} onChange={(r) => { setRule(r); onChange(r); }} />;
}

describe("SegmentRuleEditor", () => {
  it("offers only the supplied attributes", () => {
    render(<Harness />);
    const field = screen.getByLabelText("Field");
    expect(within(field).getAllByRole("option").map((o) => o.textContent)).toEqual(["Choose a field…", "Tag", "Last seen", "Source"]);
    
  });

  it("offers only the operators the schema allows for the chosen attribute", () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Field"), { target: { value: "last_seen" } });
    const ops = screen.getByLabelText("Condition");
    expect(within(ops).getAllByRole("option").map((o) => o.textContent)).toEqual(["Choose…", "before", "after"]);
    expect(screen.queryByText("is not")).not.toBeInTheDocument();
  });

  it("renders the value control the attribute declares", () => {
    render(<Harness />);
    const field = screen.getByLabelText("Field");
    fireEvent.change(field, { target: { value: "tag" } });
    expect(screen.getByLabelText("Value").tagName).toBe("SELECT");
    fireEvent.change(field, { target: { value: "last_seen" } });
    expect(screen.getByLabelText("Value")).toHaveAttribute("type", "date");
    fireEvent.change(field, { target: { value: "source" } });
    expect(screen.getByLabelText("Value")).toHaveAttribute("type", "text");
  });

  it("resets operator and value when the attribute changes", () => {
    const onChange = vi.fn();
    render(<Harness initial={{ conditions: [{ id: "c1", attribute: "tag", operator: "is", value: "vip" }] }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Field"), { target: { value: "source" } });
    expect(onChange).toHaveBeenLastCalledWith({ id: "g1", match: "all", conditions: [{ id: "c1", attribute: "source", operator: "", value: "" }] });
  });

  it("adds and removes conditions through callbacks", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Add condition" }));
    expect(onChange).toHaveBeenLastCalledWith({ id: "g1", match: "all", conditions: [{ id: "c1", attribute: "", operator: "", value: "" }, { id: "g1-c2", attribute: "", operator: "", value: "" }] });
    fireEvent.click(screen.getByRole("button", { name: "Remove condition 1" }));
    expect(onChange).toHaveBeenLastCalledWith({ id: "g1", match: "all", conditions: [{ id: "g1-c2", attribute: "", operator: "", value: "" }] });
  });

  it("shows AND/OR grouping only when the contract supports it", () => {
    const { rerender } = render(<Harness />);
    expect(screen.queryByRole("radiogroup", { name: "Match mode" })).not.toBeInTheDocument();
    rerender(<Harness allowMatchMode />);
    fireEvent.click(screen.getByLabelText("Match any"));
    expect(screen.getByLabelText("Match any")).toBeChecked();
  });

  it("validates incomplete conditions with accessible descriptions", () => {
    render(<Harness initial={{ conditions: [{ id: "c1", attribute: "tag", operator: "", value: "" }] }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("This condition needs a field, a condition and a value.");
    const field = screen.getByLabelText("Field");
    fireEvent.change(field, { target: { value: "tag" } });
    expect(screen.getByLabelText("Field")).toHaveAccessibleDescription("Labels you put on a contact");
  });

  it("produces a typed rule representation and runs no query", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Field"), { target: { value: "source" } });
    fireEvent.change(screen.getByLabelText("Condition"), { target: { value: "is" } });
    fireEvent.change(screen.getByLabelText("Value"), { target: { value: "import" } });
    expect(onChange).toHaveBeenLastCalledWith({ id: "g1", match: "all", conditions: [{ id: "c1", attribute: "source", operator: "is", value: "import" }] });
    expect(screen.queryByText(/contacts found|matching contacts/)).not.toBeInTheDocument();
  });
});
