import { beforeEach, describe, expect, it, vi } from "vitest";
import { ComposerConflictError, saveComposerEvent } from "./eventComposerRepo";
import type { AdminEventPayload } from "../../events/api/eventsRepo";


const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("../../../lib/supabase", () => ({
  supabase: { rpc: (...args: unknown[]) => mocks.rpc(...args) },
}));

const payload = { title: "Mine" } as AdminEventPayload;

beforeEach(() => mocks.rpc.mockReset());

describe("saveComposerEvent", () => {
  it("sends the loaded version when editing an existing event", async () => {
    mocks.rpc.mockResolvedValue({ data: "3f0f4f2a-1b2c-4d5e-8f90-1234567890ab", error: null });
    await saveComposerEvent("3f0f4f2a-1b2c-4d5e-8f90-1234567890ab", payload, null, undefined, "2026-12-01T00:00:00Z");
    expect(mocks.rpc).toHaveBeenCalledWith("save_event_checked", {
      p_event_id: "3f0f4f2a-1b2c-4d5e-8f90-1234567890ab",
      p_payload: payload,
      p_publish: null,
      p_expected_updated_at: "2026-12-01T00:00:00Z",
    });
  });

  it("turns a stale save into a conflict carrying the current version", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "40001",
        message: "This event was changed by someone else.",
        details: '{"currentUpdatedAt": "2026-12-02T00:00:00+00:00", "expectedUpdatedAt": "2026-12-01T00:00:00+00:00"}',
      },
    });
    const result = saveComposerEvent("3f0f4f2a-1b2c-4d5e-8f90-1234567890ab", payload, null, undefined, "2026-12-01T00:00:00Z");
    await expect(result).rejects.toBeInstanceOf(ComposerConflictError);
    await result.catch((error: ComposerConflictError) => {
      expect(error.currentUpdatedAt).toBe("2026-12-02T00:00:00+00:00");
    });
  });

  it("keeps other errors as plain messages", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "Moderator role required" } });
    await expect(saveComposerEvent("3f0f4f2a-1b2c-4d5e-8f90-1234567890ab", payload, null)).rejects.toThrow("Moderator role required");
  });
});
