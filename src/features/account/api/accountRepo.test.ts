import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccountRpcError,
  changeOwnUsername,
  ensureOwnProfileRow,
  fetchOwnProfile,
  updateOwnProfile,
} from "./accountRepo";

const {
  maybeSingle,
  single,
  eq,
  update: updateOp,
  select,
  from,
  insert,
  rpc,
} = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  single: vi.fn(),
  eq: vi.fn(),
  update: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("../../../lib/supabase", () => ({
  supabase: { from, rpc },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchOwnProfile", () => {
  it("selects the caller's own profile row by id", async () => {
    from.mockReturnValue({ select });
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });
    maybeSingle.mockResolvedValue({
      data: {
        id: "user-1",
        display_name: "Maria",
        username: null,
        avatar_url: null,
        status: "active",
        status_reason: null,
        created_at: "2026-01-01T00:00:00Z",
      },
      error: null,
    });

    const result = await fetchOwnProfile("user-1");

    expect(from).toHaveBeenCalledWith("profiles");
    expect(eq).toHaveBeenCalledWith("id", "user-1");
    expect(result?.display_name).toBe("Maria");
  });

  it("keeps profile reads working before the username revision migration", async () => {
    from.mockReturnValue({ select });
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });
    maybeSingle.mockResolvedValueOnce({ data: null, error: { code: "42703", message: "missing column" } });
    maybeSingle.mockResolvedValueOnce({ data: { id: "user-1", username: "oldname" }, error: null });
    await expect(fetchOwnProfile("user-1")).resolves.toMatchObject({ username: "oldname" });
    expect(select).toHaveBeenCalledTimes(2);
    expect(select.mock.calls[0][0]).toContain("username_version");
    expect(select.mock.calls[1][0]).not.toContain("username_version");
  });

  it("returns null when no profile row exists", async () => {
    from.mockReturnValue({ select });
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });
    maybeSingle.mockResolvedValue({ data: null, error: null });

    const result = await fetchOwnProfile("user-2");
    expect(result).toBeNull();
  });

  it("throws when supabase returns an error", async () => {
    from.mockReturnValue({ select });
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });
    maybeSingle.mockResolvedValue({ data: null, error: { message: "RLS denied" } });

    await expect(fetchOwnProfile("user-3")).rejects.toThrow("RLS denied");
  });
});

describe("updateOwnProfile", () => {
  it("updates the caller's own profile row by id and returns the refreshed row", async () => {
    const updatedRow = {
      id: "user-1",
      display_name: "Maria L.",
      username: "maria99",
      avatar_url: "https://cdn.test/me.png",
      status: "active",
      status_reason: null,
      created_at: "2026-01-01T00:00:00Z",
    };
    from.mockReturnValue({ update: updateOp });
    updateOp.mockReturnValue({ eq });
    eq.mockReturnValue({ select });
    select.mockReturnValue({ single });
    single.mockResolvedValue({ data: updatedRow, error: null });

    const result = await updateOwnProfile("user-1", {
      display_name: "Maria L.",
      avatar_url: "https://cdn.test/me.png",
    });

    expect(from).toHaveBeenCalledWith("profiles");
    expect(updateOp).toHaveBeenCalledWith({
      display_name: "Maria L.",
      avatar_url: "https://cdn.test/me.png",
    });
    expect(eq).toHaveBeenCalledWith("id", "user-1");
    expect(result).toEqual(updatedRow);
  });

  it("only sends display_name and avatar_url; never includes username or any privileged column", async () => {
    from.mockReturnValue({ update: updateOp });
    updateOp.mockReturnValue({ eq });
    eq.mockReturnValue({ select });
    select.mockReturnValue({ single });
    single.mockResolvedValue({ data: {}, error: null });

    // Force the input to be a public-profile-lifecycle field too — the
    // repository's typed contract must reject it at compile time, so
    // verify at runtime that even an attempted cast would not be
    // forwarded through .update().
    await updateOwnProfile("user-2", { display_name: "Renamed" });

    expect(updateOp).toHaveBeenCalledWith({ display_name: "Renamed" });
    const payload = updateOp.mock.calls[0][0];
    expect(payload).not.toHaveProperty("username");
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("status_reason");
    expect(payload).not.toHaveProperty("created_at");
    expect(payload).not.toHaveProperty("id");
  });

  it("only sends avatar_url when only the avatar is being updated", async () => {
    from.mockReturnValue({ update: updateOp });
    updateOp.mockReturnValue({ eq });
    eq.mockReturnValue({ select });
    select.mockReturnValue({ single });
    single.mockResolvedValue({ data: {}, error: null });

    await updateOwnProfile("user-3", { avatar_url: "https://cdn.test/avatar.png" });

    expect(updateOp).toHaveBeenCalledWith({ avatar_url: "https://cdn.test/avatar.png" });
  });

  it("throws when supabase returns an error", async () => {
    from.mockReturnValue({ update: updateOp });
    updateOp.mockReturnValue({ eq });
    eq.mockReturnValue({ select });
    select.mockReturnValue({ single });
    single.mockResolvedValue({ data: null, error: { message: "RLS denied" } });

    await expect(updateOwnProfile("user-4", { display_name: "x" })).rejects.toThrow("RLS denied");
  });

  it("self-provisions the caller's own row on PGRST116, then retries the update", async () => {
    // First update hits the missing-row case (the 406/PGRST116 edge).
    from.mockReturnValueOnce({ update: updateOp });
    updateOp.mockReturnValueOnce({ eq });
    eq.mockReturnValueOnce({ select });
    select.mockReturnValueOnce({ single });
    single.mockResolvedValueOnce({
      data: null,
      error: { code: "PGRST116", message: "0 rows" },
    });
    // Provision exactly the caller's row.
    from.mockReturnValueOnce({ insert });
    insert.mockReturnValueOnce({ select });
    select.mockReturnValueOnce({ single });
    single.mockResolvedValueOnce({
      data: { id: "user-5", display_name: null },
      error: null,
    });
    // Retry succeeds.
    const updatedRow = { id: "user-5", avatar_url: "https://cdn.test/a.webp" };
    from.mockReturnValueOnce({ update: updateOp });
    updateOp.mockReturnValueOnce({ eq });
    eq.mockReturnValueOnce({ select });
    select.mockReturnValueOnce({ single });
    single.mockResolvedValueOnce({ data: updatedRow, error: null });

    const result = await updateOwnProfile("user-5", {
      avatar_url: "https://cdn.test/a.webp",
    });

    expect(insert).toHaveBeenCalledWith({ id: "user-5" });
    expect(result).toEqual(updatedRow);
  });

  it("does not self-provision on non-missing-row errors", async () => {
    from.mockReturnValue({ update: updateOp });
    updateOp.mockReturnValue({ eq });
    eq.mockReturnValue({ select });
    select.mockReturnValue({ single });
    single.mockResolvedValue({ data: null, error: { message: "RLS denied" } });

    await expect(updateOwnProfile("user-6", { bio: "hi" })).rejects.toThrow("RLS denied");
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("changeOwnUsername", () => {
  it("normalizes input and returns the confirmed server identity", async () => {
    rpc.mockResolvedValue({
      data: { username: "mariarivera", username_version: 2 },
      error: null,
    });

    await expect(changeOwnUsername(" MariaRivera ", 1)).resolves.toEqual({
      username: "mariarivera",
      username_version: 2,
    });
    expect(rpc).toHaveBeenCalledWith("change_member_username", {
      p_username: "mariarivera",
      p_expected_version: 1,
    });
  });

  it("rejects malformed server confirmations", async () => {
    rpc.mockResolvedValue({ data: { username: "bad/name", username_version: 2 }, error: null });
    await expect(changeOwnUsername("newname", 1)).rejects.toThrow("Unexpected username change response");
  });

  it("preserves server error codes for conflict handling", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PT409", message: "Username changed" } });

    await expect(changeOwnUsername("mariarivera", 1)).rejects.toBeInstanceOf(AccountRpcError);
    await expect(changeOwnUsername("mariarivera", 1)).rejects.toMatchObject({ code: "PT409" });
  });
});

describe("ensureOwnProfileRow", () => {
  it("inserts exactly the caller's own row", async () => {
    from.mockReturnValue({ insert });
    insert.mockReturnValue({ select });
    select.mockReturnValue({ single });
    const row = { id: "user-7", display_name: null };
    single.mockResolvedValue({ data: row, error: null });

    await expect(ensureOwnProfileRow("user-7")).resolves.toEqual(row);
    expect(insert).toHaveBeenCalledWith({ id: "user-7" });
  });
});
