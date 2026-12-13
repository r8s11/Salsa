import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useDjUnsavedWarning } from "./useDjUnsavedWarning";

function Harness({ dirty }: { dirty: boolean }) {
  const leaveDialog = useDjUnsavedWarning(dirty);
  return (
    <div>
      <a href="/target">Go to target</a>
      {leaveDialog}
    </div>
  );
}

function setup(dirty: boolean) {
  return render(
    <MemoryRouter initialEntries={["/editor"]}>
      <Routes>
        <Route path="/editor" element={<Harness dirty={dirty} />} />
        <Route path="/target" element={<p>Target page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("useDjUnsavedWarning", () => {
  it("shows the in-app dialog on a dirty leave click; Stay closes it and refocuses the link", async () => {
    setup(true);
    const link = screen.getByRole("link", { name: "Go to target" });
    await userEvent.click(link);
    const dialog = await screen.findByRole("dialog", { name: /unsaved changes/i });
    expect(dialog).toHaveTextContent("Leave without saving your DJ profile changes?");
    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(link);
  });

  it("navigates on Leave from the dialog", async () => {
    setup(true);
    await userEvent.click(screen.getByRole("link", { name: "Go to target" }));
    await userEvent.click(await screen.findByRole("button", { name: "Leave" }));
    expect(await screen.findByText("Target page")).toBeInTheDocument();
  });

  it("does not intercept navigation when clean", async () => {
    setup(false);
    await userEvent.click(screen.getByRole("link", { name: "Go to target" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
