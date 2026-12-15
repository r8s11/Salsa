import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AudienceSegmentBuilder } from "./AudienceSegmentBuilder";

describe("AudienceSegmentBuilder", () => {
  it("composes the name area with rule groups and the rule editor slot", () => {
    render(<AudienceSegmentBuilder />);
    expect(screen.getByLabelText("Segment name")).toBeInTheDocument();
    expect(screen.getByLabelText("Description (optional)")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Rule group 1" })).toBeInTheDocument();
    expect(screen.getAllByText(/No conditions yet/).length).toBeGreaterThan(0);
  });

  it("adds and removes rule groups through callbacks", () => {
    render(<AudienceSegmentBuilder />);
    fireEvent.click(screen.getByRole("button", { name: "Add rule group" }));
    expect(screen.getByRole("group", { name: "Rule group 2" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Remove group" })[0]).toBeEnabled();
    fireEvent.click(screen.getAllByRole("button", { name: "Remove group" })[1]);
    expect(screen.queryByRole("group", { name: "Rule group 2" })).not.toBeInTheDocument();
  });

  it("keeps at least one group", () => {
    render(<AudienceSegmentBuilder />);
    expect(screen.getByRole("button", { name: "Remove group" })).toBeDisabled();
  });

  it("lets the parent render its own editor per group", () => {
    render(<AudienceSegmentBuilder ruleEditor={(group, index) => <button type="button">Edit group {index + 1} ({group.id})</button>} />);
    expect(screen.getByRole("button", { name: "Edit group 1 (group-1)" })).toBeInTheDocument();
  });

  it("shows a human-readable summary of the configured rules", () => {
    render(
      <AudienceSegmentBuilder
        initialDraft={{
          name: "NYC VIPs",
          description: "",
          groups: [
            { id: "g1", match: "all", conditions: [{ attribute: "tag", operator: "is", value: "vip" }, { attribute: "city", operator: "is", value: "nyc" }] },
            { id: "g2", match: "any", conditions: [{ attribute: "source", operator: "is", value: "import" }] },
          ],
        }}
      />,
    );
    expect(screen.getByText("“NYC VIPs”: 2 rule groups")).toBeInTheDocument();
    expect(screen.getByText("Group 1: tag is vip and city is nyc")).toBeInTheDocument();
    expect(screen.getByText("Group 2: source is import")).toBeInTheDocument();
  });

  it("shows an estimated size only when the preview service supplies one", () => {
    const onPreview = vi.fn();
    const { rerender } = render(<AudienceSegmentBuilder onPreview={onPreview} previewLoading />);
    expect(screen.getByRole("button", { name: "Checking size…" })).toBeInTheDocument();
    expect(screen.queryByText(/contacts match/)).not.toBeInTheDocument();
    rerender(<AudienceSegmentBuilder onPreview={onPreview} preview={{ estimatedSize: "1,204", note: "From your contacts only." }} />);
    expect(screen.getByRole("status")).toHaveTextContent("About 1,204 contacts match. From your contacts only.");
    rerender(<AudienceSegmentBuilder onPreview={onPreview} preview={{}} />);
    expect(screen.getByRole("status")).toHaveTextContent("The preview service has no size yet.");
  });

  it("labels dynamic versus saved only when the contract has that distinction", () => {
    const { rerender } = render(<AudienceSegmentBuilder />);
    expect(screen.queryByText(/dynamic segment|saved segment/)).not.toBeInTheDocument();
    rerender(<AudienceSegmentBuilder kind="dynamic" />);
    expect(screen.getByText(/dynamic segment/)).toBeInTheDocument();
    rerender(<AudienceSegmentBuilder kind="saved" />);
    expect(screen.getByText(/saved segment/)).toBeInTheDocument();
  });

  it("refuses to save an incomplete rule and reports why", () => {
    const onSave = vi.fn();
    render(
      <AudienceSegmentBuilder
        initialDraft={{ name: "Draft", description: "", groups: [{ id: "g1", conditions: [{ attribute: "tag", operator: "", value: "" }] }] }}
        onSave={onSave}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Every condition needs an attribute and an operator");
    expect(screen.getByRole("button", { name: "Save segment" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Save segment" }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves the definition through the callback without evaluating membership", () => {
    const onSave = vi.fn();
    render(
      <AudienceSegmentBuilder
        initialDraft={{ name: "NYC VIPs", description: "VIPs in NYC", groups: [{ id: "g1", match: "all", conditions: [{ attribute: "tag", operator: "is", value: "vip" }] }] }}
        onSave={onSave}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save segment" }));
    expect(onSave).toHaveBeenCalledWith({ name: "NYC VIPs", description: "VIPs in NYC", groups: [{ id: "g1", match: "all", conditions: [{ attribute: "tag", operator: "is", value: "vip" }] }] });
    expect(screen.queryByText(/members|matching contacts are/)).not.toBeInTheDocument();
  });
});
