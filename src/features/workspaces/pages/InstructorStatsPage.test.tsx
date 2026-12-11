import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InstructorStatsPage from "./InstructorStatsPage";
import type { WorkspaceRole } from "../model";
import type { InstructorOwnerStats, InstructorMetric } from "../../../shared/analytics/instructorStats";

const fixture = vi.hoisted(() => ({ fetch: vi.fn(), role: "owner" as WorkspaceRole }));
vi.mock("../components/WorkspaceFrame", () => ({
  default: ({ children }: { children: (workspace: { role: WorkspaceRole }) => ReactNode }) => children({ role: fixture.role }),
}));
vi.mock("../api/workspacesRepo", async (importOriginal) => ({
  ...await importOriginal<typeof import("../api/workspacesRepo")>(),
  fetchInstructorOwnerStats: fixture.fetch,
}));

const notTracked = { state: "not_tracked", value: null, since: null } as const;
const measured = (value: number): InstructorMetric => ({ state: "measured", value, since: "2026-12-04" });
const empty = {
  view: notTracked, inquiries: notTracked, replied: notTracked, two_way: notTracked,
  appearance: notTracked, book_click: notTracked, accepted: notTracked, completed: notTracked,
};
const totals: InstructorOwnerStats = {
  days_7: { ...empty, view: measured(18), inquiries: measured(3), replied: measured(2), two_way: measured(1), book_click: measured(9) },
  days_30: { ...empty, view: measured(44) },
};

function renderPage(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/host/instructors/artist/stats"]}>
        <Routes><Route path="/host/instructors/:id/stats" element={<InstructorStatsPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fixture.fetch.mockReset();
  fixture.role = "owner";
});

it("shows the pilot metrics first, with separate click and inquiry counts for both UTC windows", async () => {
  fixture.fetch.mockResolvedValue(totals);
  renderPage();
  const week = await screen.findByRole("region", { name: "Last 7 days" });
  expect(within(week).getAllByRole("term").slice(0, 4).map((term) => term.querySelector("strong")?.textContent)).toEqual([
    "Profile visits", "Inquiries", "Replied", "Two-way conversations",
  ]);
  expect(within(week).getByText("Counted separately; clicks are not matched to inquiries.")).toBeInTheDocument();
  expect(within(week).getByText("9")).toBeInTheDocument();
  expect(within(week).getByText("3")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Last 30 days" })).getByText("44")).toBeInTheDocument();
  expect(week).not.toHaveTextContent(/popular|trending|featured|top instructor|conversion rate/i);
});

it("keeps an untracked response distinct from a measured zero", async () => {
  fixture.fetch.mockResolvedValue({ days_7: empty, days_30: empty });
  renderPage();
  const week = await screen.findByRole("region", { name: "Last 7 days" });
  expect(within(week).getAllByText("Not tracked yet")).toHaveLength(8);
  expect(within(week).queryByText(/Counting since/)).not.toBeInTheDocument();
  expect(within(week).queryByText("0")).not.toBeInTheDocument();
});

it("renders measured zero with its date alongside untracked metrics", async () => {
  fixture.fetch.mockResolvedValue({ days_7: { ...empty, view: measured(0) }, days_30: empty });
  renderPage();
  const week = within(await screen.findByRole("region", { name: "Last 7 days" }));
  expect(week.getByText("0")).toBeInTheDocument();
  expect(week.getByText("Dec 4, 2026")).toBeInTheDocument();
  expect(week.getAllByText("Not tracked yet")).toHaveLength(7);
});

it("reports withholding and absent denominators without displaying a value", async () => {
  fixture.fetch.mockResolvedValue({
    days_7: { ...empty, view: { state: "suppressed", value: null, since: null }, replied: { state: "no_denominator", value: null, since: null } },
    days_30: empty,
  });
  renderPage();
  const week = within(await screen.findByRole("region", { name: "Last 7 days" }));
  expect(week.getByText("Too few to show")).toBeInTheDocument();
  expect(week.getByText("No inquiries to measure yet")).toBeInTheDocument();
  expect(week.queryByText(/Counting since|0%/)).not.toBeInTheDocument();
});

it("recovers from a failed read without representing it as an untracked metric", async () => {
  fixture.fetch.mockRejectedValueOnce(new Error("Network failed")).mockResolvedValue(totals);
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t load instructor stats.");
  expect(screen.queryByText("Not tracked yet")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("18")).toBeInTheDocument();
});

it.each(["manager", "editor", "admin"] as const)("does not show private totals to the %s after reopening the route", async (role) => {
  const client = new QueryClient();
  fixture.fetch.mockResolvedValue(totals);
  const owner = renderPage(client);
  expect(await screen.findByText("18")).toBeInTheDocument();
  owner.unmount();
  fixture.role = role;
  renderPage(client);
  expect(screen.getByRole("alert")).toHaveTextContent("Only the verified owner can view these stats.");
  expect(screen.queryByText("18")).not.toBeInTheDocument();
});
