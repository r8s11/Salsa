import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, type InvalidateQueryFilters } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MY_GALLERY_KEY,
  MY_MEMBER_CONNECTIONS_KEY,
  PUBLIC_MEMBER_PROFILE_KEY,
  useSaveGallery,
  useSetMemberConnection,
} from "./useMemberConnections";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, invalidate, wrapper };
}

const invalidatedKeys = (invalidate: ReturnType<typeof vi.spyOn>) =>
  invalidate.mock.calls.map(([filters]: [InvalidateQueryFilters?]) => JSON.stringify(filters?.queryKey));

beforeEach(() => {
  rpc.mockReset();
});

describe("member connection and gallery invalidation", () => {
  it("refreshes the member's own list and every public member page after a connection write", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useSetMemberConnection(), { wrapper });

    result.current.mutate({ kind: "school", id: "school-1", connected: true });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const keys = invalidatedKeys(invalidate);
    expect(keys).toContain(JSON.stringify([MY_MEMBER_CONNECTIONS_KEY, "user-1"]));
    expect(keys).toContain(JSON.stringify([PUBLIC_MEMBER_PROFILE_KEY]));
  });

  it("refreshes the gallery and the public page after saving gallery rows", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useSaveGallery(), { wrapper });

    result.current.mutate([{ url: "https://x/a.webp", alt: "Dancing", position: 0 }]);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpc).toHaveBeenCalledWith("profile_gallery_save", {
      p_photos: [{ url: "https://x/a.webp", alt: "Dancing", position: 0 }],
    });
    const keys = invalidatedKeys(invalidate);
    expect(keys).toContain(JSON.stringify([MY_GALLERY_KEY, "user-1"]));
    expect(keys).toContain(JSON.stringify([PUBLIC_MEMBER_PROFILE_KEY]));
  });

  it("invalidates nothing when the write is refused", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "You do not manage this listing.", code: "42501" } });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useSetMemberConnection(), { wrapper });

    result.current.mutate({ kind: "school", id: "school-1", connected: true });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidatedKeys(invalidate)).toEqual([]);
  });
});
