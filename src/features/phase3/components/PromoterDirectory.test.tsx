import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterDirectory } from "./PromoterDirectory";
describe("PromoterDirectory", () => {
  it("renders items", () => { render(<PromoterDirectory items={[{ id: "1", name: "A" }]} />); expect(screen.getByText("A")).toBeInTheDocument(); });
  it("empty", () => { render(<PromoterDirectory items={[]} />); expect(screen.getByText("No promoters")).toBeInTheDocument(); });
  it("loading", () => { render(<PromoterDirectory items={[]} loading />); expect(screen.getByRole("status")).toBeInTheDocument(); });
  it("select", () => { const f=vi.fn(); render(<PromoterDirectory items={[{id:"1",name:"A"}]} onSelect={f} />); fireEvent.click(screen.getByText("A")); expect(f).toHaveBeenCalledWith("1"); });
});
