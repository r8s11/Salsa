import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import AdminContentReportsPage from "./AdminContentReportsPage";

const api = vi.hoisted(() => ({ list: vi.fn(), resolve: vi.fn() }));
vi.mock("../api/contentReportsRepo", () => ({ fetchContentReports: api.list, resolveContentReport: api.resolve }));
it("shows a comment report and confirms hiding it", async () => {
  api.list.mockResolvedValue([{ id: "r1", target_kind: "comment", target_id: "c1", target_name: "DJ Luz", target_slug: "dj-luz", comment_body: "Reported text", reason: "spam", note: null, created_at: "2026-12-01T10:00:00Z" }]);
  api.resolve.mockResolvedValue(undefined);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><AdminContentReportsPage /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Reported text")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View target" })).toHaveAttribute("href", "/dj/dj-luz#guestbook-comment-c1");
  fireEvent.click(screen.getByRole("button", { name: "Hide comment" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Hide comment" }));
  await waitFor(() => expect(api.resolve).toHaveBeenCalledWith("r1", "hide"));
  expect(await screen.findByRole("status")).toHaveTextContent("Report resolved.");
});
