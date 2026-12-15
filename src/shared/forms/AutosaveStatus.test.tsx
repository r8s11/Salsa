import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AutosaveStatus from "./AutosaveStatus";

describe("AutosaveStatus", () => {
  it("announces each state politely, without claiming a save before it happened", () => {
    const { rerender } = render(<AutosaveStatus status="pending" />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Unsaved changes");
    expect(status.textContent).not.toMatch(/^Draft saved$/);

    rerender(<AutosaveStatus status="saving" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saving…");
    expect(screen.getByRole("status")).not.toHaveTextContent(/^Draft saved$/);

    rerender(<AutosaveStatus status="saved" />);
    expect(screen.getByRole("status")).toHaveTextContent("Draft saved");
  });

  it("shows the reason when a save has gone wrong", () => {
    render(<AutosaveStatus status="error" error="offline" />);
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't save your draft: offline");
  });

  it("stays out of the way in the idle state", () => {
    render(<AutosaveStatus status="idle" />);
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(screen.getByRole("status")).toHaveAttribute("data-status", "idle");
  });
});
