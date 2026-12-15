import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterAssignmentPanel } from "./PromoterAssignmentPanel";
describe("PromoterAssignmentPanel", () => {
  it("renders", () => { render(<PromoterAssignmentPanel promoters={[{id:"1",name:"P"}]} assignedIds={[]} />); expect(screen.getByText("P")).toBeInTheDocument(); });
  it("toggle", () => { const f=vi.fn(); render(<PromoterAssignmentPanel promoters={[{id:"1",name:"P"}]} assignedIds={[]} onToggle={f} />); fireEvent.click(screen.getByRole("checkbox")); expect(f).toHaveBeenCalledWith("1"); });
});
