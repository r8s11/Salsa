import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEventRecord } from "./eventCreationService";
import { UncertainWriteError } from "./uncertainWrite";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("../../../lib/supabase", () => ({
  supabase: { rpc: (...args: unknown[]) => mocks.rpc(...args) },
}));

describe("createEventRecord", () => {
  beforeEach(() => {
    mocks.rpc.mockReset();
  });

  it("routes admin composer creates through the existing entity-aware RPC with a request id", async () => {
    mocks.rpc.mockResolvedValue({ data: "event-1", error: null });
    await expect(
      createEventRecord({
        channel: "admin-composer",
        payload: { title: "Salsa Night" },
        publish: false,
        requestId: "request-0",
      })
    ).resolves.toBe("event-1");
    expect(mocks.rpc).toHaveBeenCalledWith("save_event_with_entities", {
      p_request_id: "request-0",
      p_event_id: null,
      p_payload: { title: "Salsa Night" },
      p_publish: false,
    });
  });

  it("generates a retry id when an admin composer caller omits one", async () => {
    mocks.rpc.mockResolvedValue({ data: "event-composer", error: null });
    await createEventRecord({
      channel: "admin-composer",
      payload: { title: "Salsa Night" },
      publish: null,
    });
    const [, args] = mocks.rpc.mock.calls[0];
    expect(args.p_request_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });

  it("sends the same request id on a retry, so a duplicate create is answered with the first event", async () => {
    // The server deduplicates (actor, request id) under an advisory lock; the
    // client's part is to reuse the id rather than mint a new one per attempt.
    mocks.rpc.mockResolvedValueOnce({ data: "event-1", error: null });
    mocks.rpc.mockResolvedValueOnce({ data: "event-1", error: null });
    const attempt = () =>
      createEventRecord({ channel: "admin-composer", payload: { title: "Salsa Night" }, publish: false, requestId: "request-retry" });
    expect(await attempt()).toBe("event-1");
    expect(await attempt()).toBe("event-1");
    const ids = mocks.rpc.mock.calls.map(([, args]) => (args as { p_request_id: string }).p_request_id);
    expect(ids).toEqual(["request-retry", "request-retry"]);
  });

  it("marks lost admin composer responses as uncertain instead of retrying silently", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "network" }, status: 503 });
    await expect(
      createEventRecord({
        channel: "admin-composer",
        payload: { title: "Salsa Night" },
        publish: null,
        requestId: "request-lost",
      })
    ).rejects.toBeInstanceOf(UncertainWriteError);
  });

  it("routes admin desk creates with submitter identity and a retry-safe request id", async () => {
    mocks.rpc.mockResolvedValue({ data: "event-2", error: null });
    await createEventRecord({
      channel: "admin-desk",
      payload: { title: "Salsa Night" },
      submitter: { id: "user-1", email: "host@example.com" },
      publish: true,
      requestId: "request-1",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("save_event_with_entities", {
      p_request_id: "request-1",
      p_event_id: null,
      p_payload: {
        title: "Salsa Night",
        submitter_id: "user-1",
        submitter_email: "host@example.com",
      },
      p_publish: true,
    });
  });

  it("routes organizer creates through organizer_create_event with mapped errors", async () => {
    const accessError = new Error("organizer access");
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "denied", code: "42501" },
      status: 403,
    });
    await expect(
      createEventRecord({
        channel: "organizer",
        organizerId: "org-1",
        payload: { title: "Draft" },
        publish: false,
        requestId: "request-2",
        mapError: () => accessError,
      })
    ).rejects.toBe(accessError);
    expect(mocks.rpc).toHaveBeenCalledWith("organizer_create_event", {
      p_request_id: "request-2",
      p_organizer_id: "org-1",
      p_payload: { title: "Draft" },
      p_publish: false,
    });
  });

  it("routes signed-in member publication through member_publish_event", async () => {
    mocks.rpc.mockResolvedValue({ data: "event-3", error: null });
    await expect(
      createEventRecord({
        channel: "member",
        requestId: "request-3",
        payload: { title: "Member Night" },
      })
    ).resolves.toBe("event-3");
    expect(mocks.rpc).toHaveBeenCalledWith("member_publish_event", {
      p_request_id: "request-3",
      p_payload: { title: "Member Night" },
    });
  });

  it("marks lost admin responses as uncertain instead of retrying silently", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "TypeError: Failed to fetch", code: "" },
      status: 0,
    });
    await expect(
      createEventRecord({
        channel: "admin-desk",
        payload: { title: "Night" },
        submitter: { id: "user-1", email: null },
        requestId: "request-4",
      })
    ).rejects.toBeInstanceOf(UncertainWriteError);
  });
});
