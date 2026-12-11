import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createSceneRepository } from "./sceneRepo";
import { supabase } from "../../../lib/supabase";

vi.mock("../../../lib/supabase", () => ({ supabase: { rpc: vi.fn() } }));

describe("private scene cache", () => {
  beforeEach(() => vi.mocked(supabase.rpc).mockReset());

  it("reauthorizes repeated reads and clears cached content when access is revoked", async () => {
    const client = new QueryClient();
    const repo = createSceneRepository(client, "member-a");
    vi.mocked(supabase.rpc)
      .mockResolvedValueOnce({ data: [{ id: "thread", metro: "nyc", title: "Private", body: "Text", author_label: "Dancer", created_at: "2026-01-01" }], error: null } as never)
      .mockResolvedValueOnce({ data: null, error: { code: "42501", message: "Scene access denied" } } as never);

    expect((await repo.listThreads("nyc"))[0].title).toBe("Private");
    await expect(repo.listThreads("nyc")).rejects.toMatchObject({ code: "42501" });
    expect(client.getQueriesData({ queryKey: ["scene"] })).toEqual([]);
  });

  it("clears all scene data when a write receives an access denial", async () => {
    const client = new QueryClient();
    const repo = createSceneRepository(client, "member-a");
    client.setQueryData(["scene", "member-a", "thread", "nyc", "one"], { title: "Private" });
    client.setQueryData(["public", "events"], ["public"]);
    vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: null, error: { code: "42501", message: "Scene access denied" } } as never);

    await expect(repo.createReply("nyc", "one", "Reply")).rejects.toMatchObject({ code: "42501" });
    expect(client.getQueriesData({ queryKey: ["scene"] })).toEqual([]);
    expect(client.getQueryData(["public", "events"])).toEqual(["public"]);
  });

  it("does not return one member's cached thread to another member", async () => {
    const client = new QueryClient();
    const first = createSceneRepository(client, "member-a");
    const second = createSceneRepository(client, "member-b");
    vi.mocked(supabase.rpc)
      .mockResolvedValueOnce({ data: [{ id: "one", metro: "nyc", title: "First", body: "Text", author_label: "Dancer", created_at: "2026-01-01" }], error: null } as never)
      .mockResolvedValueOnce({ data: [], error: null } as never);

    expect((await first.getThread("nyc", "one"))?.title).toBe("First");
    expect(await second.getThread("nyc", "one")).toBeNull();
  });
});
