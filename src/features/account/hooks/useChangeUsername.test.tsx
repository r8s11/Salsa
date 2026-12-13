import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { useChangeUsername } from "./useChangeUsername";

const { changeOwnUsername } = vi.hoisted(() => ({ changeOwnUsername: vi.fn() }));
vi.mock("../api/accountRepo", () => ({ changeOwnUsername }));

function setup() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const profile = { id: "user-1", username: "oldname", username_version: 1, display_name: "Maria" };
  client.setQueryData(["profile", "mine", "user-1"], profile);
  for (const key of [["public-member-profile", "oldname"], ["member-friend-state", "oldname"], ["member-friend-requests"]]) {
    client.setQueryData(key, {});
  }
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, profile, ...renderHook(() => useChangeUsername("user-1"), { wrapper }) };
}

describe("useChangeUsername", () => {
  it("applies only the confirmed identity and invalidates address-based caches", async () => {
    changeOwnUsername.mockReset().mockResolvedValue({ username: "newname", username_version: 2 });
    const { client, profile, result } = setup();
    await act(async () => { await result.current("newname", 1); });
    expect(changeOwnUsername).toHaveBeenCalledWith("newname", 1);
    expect(client.getQueryData(["profile", "mine", "user-1"])).toEqual({ ...profile, username: "newname", username_version: 2 });
    for (const key of [["public-member-profile", "oldname"], ["member-friend-state", "oldname"], ["member-friend-requests"]]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
  });

  it("never replaces a newer cached identity with an older confirmation", async () => {
    changeOwnUsername.mockReset().mockResolvedValue({ username: "oldresult", username_version: 2 });
    const { client, profile, result } = setup();
    client.setQueryData(["profile", "mine", "user-1"], { ...profile, username: "newer", username_version: 3 });
    await act(async () => { await result.current("oldresult", 1); });
    expect(client.getQueryData(["profile", "mine", "user-1"])).toMatchObject({ username: "newer", username_version: 3 });
  });

  it("never touches another account's cached profile", async () => {
    changeOwnUsername.mockReset().mockResolvedValue({ username: "newname", username_version: 2 });
    const { client, result } = setup();
    const other = { id: "user-2", username: "othername", username_version: 5 };
    client.setQueryData(["profile", "mine", "user-2"], other);

    await act(async () => {
      await result.current("newname", 1);
    });

    expect(client.getQueryData(["profile", "mine", "user-2"])).toEqual(other);
  });

  it("does not update cached identity on a failed request", async () => {
    changeOwnUsername.mockReset().mockRejectedValue(new Error("offline"));
    const { client, profile, result } = setup();
    await act(async () => { await expect(result.current("newname", 1)).rejects.toThrow("offline"); });
    expect(client.getQueryData(["profile", "mine", "user-1"])).toEqual(profile);
  });
});
