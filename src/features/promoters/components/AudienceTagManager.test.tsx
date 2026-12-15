import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AudienceTagManager } from "./AudienceTagManager";

const TAGS = [
  { id: "t1", name: "VIP", color: "#c00", usageCount: 12 },
  { id: "t2", name: "New York" },
];

describe("AudienceTagManager", () => {
  it("shows existing tags and supplied usage counts", () => {
    render(<AudienceTagManager tags={TAGS} />);
    expect(screen.getByText("VIP")).toBeInTheDocument();
    expect(screen.getByText("12 contacts")).toBeInTheDocument();
    expect(screen.getByText("Usage not counted")).toBeInTheDocument();
  });

  it("uses a color only as presentation, keeping the name readable", () => {
    render(<AudienceTagManager tags={TAGS} />);
    const vip = screen.getByText("VIP");
    expect(vip).toHaveStyle({ borderLeft: "3px solid #c00" });
    expect(vip.textContent).toBe("VIP");
  });

  it("creates a tag only when authorized", () => {
    const onCreate = vi.fn();
    const { rerender } = render(<AudienceTagManager tags={TAGS} onCreate={onCreate} />);
    expect(screen.queryByLabelText("New tag name")).not.toBeInTheDocument();
    rerender(<AudienceTagManager tags={TAGS} permissions={{ create: true }} onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText("New tag name"), { target: { value: " Bachata " } });
    fireEvent.click(screen.getByRole("button", { name: "Create tag" }));
    expect(onCreate).toHaveBeenCalledWith("Bachata");
  });

  it("renames through a reviewed input", () => {
    const onRename = vi.fn();
    render(<AudienceTagManager tags={TAGS} permissions={{ rename: true }} onRename={onRename} />);
    fireEvent.click(screen.getByRole("button", { name: "Rename VIP" }));
    fireEvent.change(screen.getByLabelText("New name for VIP"), { target: { value: "Very VIP" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(onRename).toHaveBeenCalledWith("t1", "Very VIP");
  });

  it("warns before removing a tag with affected records", () => {
    const onRemove = vi.fn();
    render(<AudienceTagManager tags={TAGS} permissions={{ remove: true }} onRemove={onRemove} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove VIP" }));
    const dialog = screen.getByRole("alertdialog", { name: "Confirm removing VIP" });
    expect(dialog).toHaveTextContent("12 contacts are tagged with it");
    expect(dialog).toHaveTextContent("They stay your contacts; only the tag goes.");
    expect(onRemove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove tag" }));
    expect(onRemove).toHaveBeenCalledWith("t1");
  });

  it("omits the record warning when the parent indicates no affected records", () => {
    render(<AudienceTagManager tags={[{ id: "t3", name: "Old", usageCount: 0 }]} permissions={{ remove: true }} onRemove={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove Old" }));
    expect(screen.getByRole("alertdialog")).not.toHaveTextContent("tagged with it");
  });

  it("offers assign only when authorized and never infers membership", () => {
    const onAssign = vi.fn();
    const { rerender } = render(<AudienceTagManager tags={TAGS} onAssign={onAssign} />);
    expect(screen.queryByRole("button", { name: "Assign VIP" })).not.toBeInTheDocument();
    rerender(<AudienceTagManager tags={TAGS} permissions={{ assign: true }} onAssign={onAssign} />);
    fireEvent.click(screen.getByRole("button", { name: "Assign VIP" }));
    expect(onAssign).toHaveBeenCalledWith("t1");
    expect(screen.queryByText(/contacts now/)).not.toBeInTheDocument();
  });
});
