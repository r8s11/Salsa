import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import AdminReviewPanel from "./AdminReviewPanel";

it("keeps the review focus target and hides stale rows during loading and retry", () => {
  const ref = createRef<HTMLDivElement>();
  const retry = vi.fn();
  const panel = (items: string[], loading: boolean, errorMessage: string | null) => (
    <AdminReviewPanel ref={ref} view="pending" items={items} loading={loading}
      errorMessage={errorMessage} onRetry={retry} emptyMessage="Queue clear">
      {(id) => <li key={id}>{id}</li>}
    </AdminReviewPanel>
  );
  const { rerender } = render(panel(["old"], true, null));
  const target = screen.getByRole("tabpanel");
  expect(target).toHaveAttribute("aria-labelledby", "admin-view-tab-pending");
  expect(screen.queryByText("old")).not.toBeInTheDocument();
  rerender(panel(["old"], false, "Unavailable"));
  expect(screen.getByRole("alert")).toHaveTextContent("Unavailable");
  expect(screen.queryByText("old")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button"));
  expect(retry).toHaveBeenCalledOnce();
  rerender(panel(["new"], false, null));
  expect(screen.getByRole("listitem")).toHaveTextContent("new");
  ref.current?.focus();
  rerender(panel([], false, null));
  expect(screen.getByText("Queue clear")).toBeVisible();
  expect(target).toHaveFocus();
});
