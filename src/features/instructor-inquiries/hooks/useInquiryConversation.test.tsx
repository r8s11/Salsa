import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { InquiryUnavailableError } from "../api/inquiryRepo";
import type { InquiryThread } from "../api/inquiryApi";
import { InquiryConversation, InquiryUnavailable } from "../components/InquiryConversation";
import type { InquiryAdapter } from "./useInquiryConversation";

const LIST = ["my-assigned-inquiries"] as const;
const KEY = ["assigned-inquiry", "q1"] as const;

function List({ fetchList }: { fetchList: () => Promise<string[]> }) {
  useQuery({ queryKey: LIST, queryFn: fetchList });
  return null;
}

describe("useInquiryConversation", () => {
  it("drops a thread the server no longer shows and refreshes the list it came from", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // A thread the delegate read before the owner revoked it.
    client.setQueryData(KEY, { id: "q1", messages: [{ body: "Private message" }] } as unknown as InquiryThread);
    const fetchList = vi.fn(async () => ["q1"]);
    const read = vi.fn(async () => { throw new InquiryUnavailableError(); });
    const adapter: InquiryAdapter = { side: "provider", providerRole: "delegate", key: KEY, read, reply: vi.fn(), related: [LIST] };
    const tree = (thread: boolean) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <List fetchList={fetchList} />
          {thread && <InquiryConversation adapter={adapter} unavailable={<InquiryUnavailable />} />}
        </MemoryRouter>
      </QueryClientProvider>
    );
    // The list has loaded before the thread is opened, as when a delegate clicks a row.
    const { rerender } = render(tree(false));
    await waitFor(() => expect(client.getQueryData(LIST)).toEqual(["q1"]));
    rerender(tree(true));
    expect(await screen.findByRole("heading", { name: "This conversation isn’t available" })).toBeInTheDocument();
    expect(screen.queryByText("Private message")).toBeNull();
    expect(client.getQueryData(KEY)).toBeUndefined();
    await waitFor(() => expect(fetchList).toHaveBeenCalledTimes(2));
    // It is not asked for again on this screen.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(read).toHaveBeenCalledTimes(1);
  });
});
