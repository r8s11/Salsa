import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterApplicationForm } from "./PromoterApplicationForm";
describe("PromoterApplicationForm", () => {
  it("submits", () => { const f=vi.fn(); render(<PromoterApplicationForm name="A" email="a@b.com" onNameChange={vi.fn()} onEmailChange={vi.fn()} onSubmit={f} />); fireEvent.click(screen.getByText("Apply")); expect(f).toHaveBeenCalled(); });
  it("loading", () => { render(<PromoterApplicationForm name="" email="" onNameChange={vi.fn()} onEmailChange={vi.fn()} onSubmit={vi.fn()} loading />); expect(screen.getByText("Submitting…")).toBeInTheDocument(); });
});
