import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import DjStatsPage from "./DjStatsPage";
import { workspaceSections } from "../workspaceSections";
import type { DjStats } from "../model";

const api = vi.hoisted(() => ({ stats: vi.fn() }));
vi.mock("../components/WorkspaceFrame", () => ({ default: ({ children }: { children: (workspace: object) => unknown }) => children({}) }));
vi.mock("../api/workspacesRepo", () => ({ fetchDjStats: api.stats }));

const zeros = { visit: 0, music_play: 0, share: 0, event_click: 0 };
const stats = (overrides: Partial<DjStats> = {}): DjStats => ({
  tracking_since: "2026-11-20",
  days_7: { visit: 12, music_play: 3, share: 1, event_click: 4 },
  days_30: { visit: 40, music_play: 9, share: 2, event_click: 11 },
  followers: 5,
  inquiries: 2,
  ...overrides,
});

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/host/djs/dj/stats"]}>
        <Routes><Route path="/host/djs/:id/stats" element={<DjStatsPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("shows 7- and 30-day totals with real zeros, live counts and the tracking date", async () => {
  api.stats.mockReset();
  api.stats.mockResolvedValue(stats({ days_7: zeros }));
  renderPage();
  expect(await screen.findByText(/Tracking since/)).toBeInTheDocument();
  expect(screen.getByText("Nov 20, 2026")).toBeInTheDocument();
  const week = screen.getByRole("region", { name: "Last 7 days" });
  for (const label of ["Visits", "Music plays", "Shares", "Event clicks"]) {
    expect(within(week).getByText(label).nextElementSibling).toHaveTextContent("0");
  }
  expect(within(week).queryByText("Not tracked yet")).not.toBeInTheDocument();
  const month = screen.getByRole("region", { name: "Last 30 days" });
  expect(within(month).getByText("Visits").nextElementSibling).toHaveTextContent("40");
  expect(within(month).getByText("Event clicks").nextElementSibling).toHaveTextContent("11");
  const live = screen.getByRole("region", { name: "Right now" });
  expect(within(live).getByText("5").parentElement).toHaveTextContent("5followers");
  expect(within(live).getByText("2").parentElement).toHaveTextContent("2booking inquiries");
  expect(screen.getByText(/Counts are approximate/)).toBeInTheDocument();
  expect(api.stats).toHaveBeenCalledWith("dj");
});

it("reads Not tracked yet instead of zeros before anything is instrumented", async () => {
  api.stats.mockReset();
  api.stats.mockResolvedValue(stats({ tracking_since: null, days_7: zeros, days_30: zeros, followers: 0, inquiries: 0 }));
  renderPage();
  expect(await screen.findByText(/Not tracked yet —/)).toBeInTheDocument();
  expect(screen.queryByText(/Tracking since/)).not.toBeInTheDocument();
  const week = screen.getByRole("region", { name: "Last 7 days" });
  const month = screen.getByRole("region", { name: "Last 30 days" });
  expect(within(week).getAllByText("Not tracked yet")).toHaveLength(4);
  expect(within(month).getAllByText("Not tracked yet")).toHaveLength(4);
  // Live counts are not metrics: they stay numeric even with nothing tracked.
  const live = screen.getByRole("region", { name: "Right now" });
  const figures = within(live).getAllByText("0");
  expect(figures).toHaveLength(2);
  expect(figures[0].parentElement).toHaveTextContent("0followers");
  expect(figures[1].parentElement).toHaveTextContent("0booking inquiries");
});

it("surfaces a refused read as an error, not fake numbers", async () => {
  api.stats.mockReset();
  api.stats.mockRejectedValue(new Error("Only the verified owner of this DJ profile can do this."));
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("Only the verified owner");
  expect(screen.queryByText("Visits")).not.toBeInTheDocument();
});

it("offers Stats to DJ owners only", () => {
  const keys = (role: "owner" | "manager" | "editor" | "admin") => workspaceSections("dj", "dj-1", role).map((section) => section.key);
  expect(keys("owner")).toContain("stats");
  expect(keys("manager")).not.toContain("stats");
  expect(keys("editor")).not.toContain("stats");
  expect(keys("admin")).not.toContain("stats");
  expect(workspaceSections("dj", "dj-1", "owner").find((section) => section.key === "stats")?.to).toBe("/host/djs/dj-1/stats");
  expect(workspaceSections("school", "school-1", "owner").map((section) => section.key)).not.toContain("stats");
});
