import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import DjGuestbookPage from "./DjGuestbookPage";

const api = vi.hoisted(() => ({ queue: vi.fn(), settings: vi.fn(), moderate: vi.fn() }));
vi.mock("../components/WorkspaceFrame", () => ({ default: ({ children }: { children: (workspace: object) => unknown }) => children({}) }));
vi.mock("../api/workspacesRepo", () => ({ fetchDjGuestbookQueue: api.queue, saveDjGuestbookSettings: api.settings, moderateDjGuestbook: api.moderate }));

it("saves settings and lets the owner moderate comments", async () => {
  api.queue.mockResolvedValue({ enabled: true, requires_approval: true, items: [{ id: "c1", body: "Hello", status: "pending", author_name: "Fan", author_username: "fan" }] });
  api.settings.mockResolvedValue(undefined);
  api.moderate.mockResolvedValue(undefined);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/host/djs/dj/guestbook"]}><Routes><Route path="/host/djs/:id/guestbook" element={<DjGuestbookPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("checkbox", { name: /Show guestbook/ }));
  await waitFor(() => expect(api.settings).toHaveBeenCalledWith("dj", false, true));
  const row = screen.getByText("Hello").closest("li")!;
  fireEvent.click(within(row).getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(api.moderate).toHaveBeenCalledWith("c1", "approve"));
  fireEvent.click(within(row).getByRole("button", { name: "Hide" }));
  await waitFor(() => expect(api.moderate).toHaveBeenCalledWith("c1", "hide"));
  fireEvent.click(within(row).getByRole("button", { name: "Delete" }));
  fireEvent.click(within(row).getByRole("button", { name: "Delete for good" }));
  await waitFor(() => expect(api.moderate).toHaveBeenCalledWith("c1", "delete"));
});
