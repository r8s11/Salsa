import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { DjGuestbook } from "./DjGuestbook";

const api = vi.hoisted(() => ({ fetch: vi.fn(), post: vi.fn(), remove: vi.fn() }));
vi.mock("../../../../../contexts/useAuth", () => ({ useAuth: () => ({ user: { id: "fan" } }) }));
vi.mock("../../../api/entitiesRepo", () => ({ fetchDjGuestbook: api.fetch, postDjGuestbookComment: api.post, deleteOwnDjGuestbookComment: api.remove }));

beforeEach(() => {
  vi.clearAllMocks();
  api.fetch.mockResolvedValue({ total: 1, requires_approval: true, items: [{ id: "c1", body: "Hello", created_at: "2026-12-01T10:00:00Z", edited_at: null, mine: true, author: { name: "A member", slug: null, image_url: null } }] });
  api.post.mockResolvedValue({ status: "received", stored: true, comment_status: "pending" });
  api.remove.mockResolvedValue(undefined);
});
function show() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><DjGuestbook djId="dj" slug="dj" name="DJ" /></MemoryRouter></QueryClientProvider>);
}
it("posts plain text and acknowledges pending review", async () => {
  show();
  const input = await screen.findByLabelText("Leave a comment");
  fireEvent.change(input, { target: { value: "Great music" } });
  fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
  expect(await screen.findByText(/reviews comments before they appear/)).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledWith("dj", "Great music");
});
it("allows deleting a private author's own comment", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
  await waitFor(() => expect(api.remove).toHaveBeenCalledWith("c1"));
  expect(await screen.findByText("Comment deleted.")).toBeInTheDocument();
});
it("keeps rejected text when rate limited", async () => {
  api.post.mockResolvedValue({ status: "rate_limited", retry_after: 60 });
  show();
  const input = await screen.findByLabelText("Leave a comment");
  fireEvent.change(input, { target: { value: "Keep this" } });
  fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
  expect(input).toHaveValue("Keep this");
});
