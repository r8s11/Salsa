import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterInviteDialog } from "./PromoterInviteDialog";
describe("PromoterInviteDialog", () => {
  it("closed renders nothing", () => { const { container } = render(<PromoterInviteDialog open={false} onClose={vi.fn()} onConfirm={vi.fn()} email="" onEmailChange={vi.fn()} />); expect(container).toBeEmptyDOMElement(); });
  it("open renders", () => { render(<PromoterInviteDialog open onClose={vi.fn()} onConfirm={vi.fn()} email="a@b.com" onEmailChange={vi.fn()} />); expect(screen.getByRole("dialog")).toBeInTheDocument(); });
  it("confirm", () => { const f=vi.fn(); render(<PromoterInviteDialog open onClose={vi.fn()} onConfirm={f} email="a@b.com" onEmailChange={vi.fn()} />); fireEvent.click(screen.getByText("Send")); expect(f).toHaveBeenCalled(); });
});
