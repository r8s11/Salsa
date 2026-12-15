import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyEventResponsibilityAck } from "../../events/model/eventResponsibility";
import { UncertainWriteError } from "../../events/api/uncertainWrite";
const acknowledgement = { ...emptyEventResponsibilityAck(), admission_payments: true, signup_counts: true, guest_notices: true };
import {
  OrganizerAccessError,
  OrganizerConflictError,
  createOrganizerEvent,
  deleteOrganizerEvent,
  fetchMyOrganizers,
  fetchOrganizerEvents,
  publishOrganizerEvent,
  updateOrganizerEvent,
} from "./organizerAccessRepo";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("../../../lib/supabase", () => ({
  supabase: {
    from: (...args: unknown[]) => mocks.from(...args),
    rpc: (...args: unknown[]) => mocks.rpc(...args),
  },
}));

vi.mock("../../events/api/eventsRepo", () => ({
  projectEventTaxonomy: (rows: unknown) => rows ?? [],
}));

type Result = { data: unknown; error: { message: string } | null };

function chain(result: Result) {
  const terminal = Promise.resolve(result);
  const builder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn(() => terminal),
    maybeSingle: vi.fn(() => terminal),
  };
  return builder;
}

const memberRow = {
  member_role: "owner",
  status: "active",
  organizers: { id: "org-1", name: "Havana Club", slug: "havana-club", status: "active" },
};

describe("fetchMyOrganizers", () => {
  beforeEach(() => {
    mocks.from.mockReset();
  });

  it("projects active memberships without accepting a user id", async () => {
    mocks.from.mockReturnValue(
      chain({ data: [memberRow, { ...memberRow, organizers: null }], error: null })
    );

    const result = await fetchMyOrganizers();

    expect(result).toEqual([
      {
        organizerId: "org-1",
        organizerName: "Havana Club",
        organizerSlug: "havana-club",
        organizerStatus: "active",
        memberRole: "owner",
      },
    ]);
    expect(mocks.from).toHaveBeenCalledWith("organizer_members");
  });

  it("surfaces query errors", async () => {
    mocks.from.mockReturnValue(chain({ data: null, error: { message: "rls denied" } }));
    await expect(fetchMyOrganizers()).rejects.toThrow("rls denied");
  });
});

describe("fetchOrganizerEvents", () => {
  beforeEach(() => {
    mocks.from.mockReset();
    mocks.rpc.mockReset();
    mocks.rpc.mockResolvedValue({ data: [], error: null });
  });

  it("returns the organizer's events after a membership check", async () => {
    const eventRow = { id: "evt-1", title: "Salsa Night" };
    mocks.from
      .mockReturnValueOnce(chain({ data: memberRow, error: null }))
      .mockReturnValueOnce(chain({ data: [eventRow], error: null }));

    const result = await fetchOrganizerEvents("org-1");

    expect(result).toEqual([eventRow]);
    expect(mocks.from).toHaveBeenNthCalledWith(1, "organizer_members");
    expect(mocks.from).toHaveBeenNthCalledWith(2, "events");
    expect(mocks.rpc).toHaveBeenCalledWith("host_event_venue_zones");
  });

  it("carries the venue zone the caller cannot read directly", async () => {
    mocks.from
      .mockReturnValueOnce(chain({ data: memberRow, error: null }))
      .mockReturnValueOnce(chain({ data: [{ id: "evt-1", title: "Salsa Night" }], error: null }));
    mocks.rpc.mockResolvedValue({ data: [{ event_id: "evt-1", timezone: "America/Los_Angeles" }], error: null });

    const result = await fetchOrganizerEvents("org-1");

    expect(result[0]).toMatchObject({ id: "evt-1", venue_time_zone: "America/Los_Angeles" });
  });

  it("keeps the event's own zone over the venue zone", async () => {
    mocks.from
      .mockReturnValueOnce(chain({ data: memberRow, error: null }))
      .mockReturnValueOnce(
        chain({ data: [{ id: "evt-1", venue_time_zone: "America/Chicago" }], error: null })
      );
    mocks.rpc.mockResolvedValue({ data: [{ event_id: "evt-1", timezone: "America/Los_Angeles" }], error: null });

    const result = await fetchOrganizerEvents("org-1");

    expect(result[0]).toMatchObject({ venue_time_zone: "America/Chicago" });
  });

  it("fails instead of silently falling back when the zone read fails", async () => {
    mocks.from
      .mockReturnValueOnce(chain({ data: memberRow, error: null }))
      .mockReturnValueOnce(chain({ data: [{ id: "evt-1" }], error: null }));
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "permission denied" } });

    await expect(fetchOrganizerEvents("org-1")).rejects.toThrow("permission denied");
  });

  it("denies organizers without an active membership and never queries events", async () => {
    mocks.from.mockReturnValue(chain({ data: null, error: null }));

    await expect(fetchOrganizerEvents("org-other")).rejects.toBeInstanceOf(OrganizerAccessError);
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.from).toHaveBeenCalledWith("organizer_members");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("updateOrganizerEvent", () => {
  beforeEach(() => {
    mocks.rpc.mockReset();
  });

  it("routes through the organizer_update_event RPC with server-side authorization", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });

    await updateOrganizerEvent("evt-1", { title: "New title" });

    expect(mocks.rpc).toHaveBeenCalledWith("organizer_update_event", {
      p_event_id: "evt-1",
      p_payload: { title: "New title" },
      p_expected_updated_at: null,
    });
  });

  it("propagates RPC denials (cross-organizer, editor, anonymous)", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "active owner or manager membership required" },
    });

    await expect(updateOrganizerEvent("evt-2", { title: "x" })).rejects.toThrow(
      "active owner or manager membership required"
    );
  });

  it("sends the loaded version and turns a stale save into a conflict", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });
    await updateOrganizerEvent("evt-3", { title: "Mine" }, "2026-12-01T00:00:00Z");
    expect(mocks.rpc).toHaveBeenCalledWith("organizer_update_event", {
      p_event_id: "evt-3",
      p_payload: { title: "Mine" },
      p_expected_updated_at: "2026-12-01T00:00:00Z",
    });
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "40001", message: "This event was changed in another tab or by someone else." },
    });
    await expect(
      updateOrganizerEvent("evt-3", { title: "Mine" }, "2026-12-01T00:00:00Z")
    ).rejects.toBeInstanceOf(OrganizerConflictError);
  });
});

describe("publishOrganizerEvent", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("passes the publication acknowledgement to organizer_publish_event", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    await publishOrganizerEvent("evt-1", acknowledgement);
    expect(mocks.rpc).toHaveBeenCalledWith("organizer_publish_event", { p_event_id: "evt-1", p_ack: acknowledgement });
  });

  it("maps 42501 denials to OrganizerAccessError", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "event is not organizer-owned", code: "42501" },
    });
    await expect(publishOrganizerEvent("evt-2", acknowledgement)).rejects.toBeInstanceOf(OrganizerAccessError);
  });

  it("keeps other failures as plain errors, including non-draft events", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        message: "only a draft event can be published (current status: approved)",
        code: "55000",
      },
    });
    const failure = await publishOrganizerEvent("evt-3", acknowledgement).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(OrganizerAccessError);
  });
});

describe("createOrganizerEvent", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("sends the selected organizer and publish intent to the authorized RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: "evt-new", error: null });

    await expect(
      createOrganizerEvent(
        "org-1",
        { title: "Salsa Night", event_type: "social", dance_styles: [] },
        true
      )
    ).resolves.toBe("evt-new");
    expect(mocks.rpc).toHaveBeenCalledWith("organizer_create_event", {
      p_request_id: expect.any(String),
      p_organizer_id: "org-1",
      p_payload: { title: "Salsa Night", event_type: "social", dance_styles: [] },
      p_publish: true,
    });
  });

  it("reuses an unchanged request id so a retry cannot create a second event", async () => {
    mocks.rpc.mockResolvedValue({ data: "evt-new", error: null });
    const payload = { title: "Salsa Night", event_type: "social" as const, dance_styles: [] };

    await createOrganizerEvent("org-1", payload, true, "req-1");
    await createOrganizerEvent("org-1", payload, true, "req-1");

    expect(mocks.rpc.mock.calls.map(([, args]) => args.p_request_id)).toEqual(["req-1", "req-1"]);
  });

  it("forwards the full event type list without stripping it", async () => {
    mocks.rpc.mockResolvedValue({ data: "evt-new", error: null });
    const payload = {
      title: "Rumba Night",
      event_type: "concert",
      event_types: ["concert" as const, "live_music" as const],
      dance_styles: [],
    };

    await createOrganizerEvent("org-1", payload, false);

    expect(mocks.rpc).toHaveBeenCalledWith("organizer_create_event", {
      p_request_id: expect.any(String),
      p_organizer_id: "org-1",
      p_payload: payload,
      p_publish: false,
    });
  });

  it("reports a lost or gateway-timed-out response as uncertain, not as a failure", async () => {
    const payload = { title: "Salsa Night", event_type: "social", dance_styles: [] };
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "TypeError: Failed to fetch", code: "" },
      status: 0,
    });
    await expect(createOrganizerEvent("org-1", payload, true)).rejects.toBeInstanceOf(
      UncertainWriteError
    );
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "Gateway Timeout" }, status: 504 });
    await expect(createOrganizerEvent("org-1", payload, true)).rejects.toBeInstanceOf(
      UncertainWriteError
    );
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "Choose a venue.", code: "22023" },
      status: 400,
    });
    const rejected = await createOrganizerEvent("org-1", payload, true).catch((e: unknown) => e);
    expect(rejected).not.toBeInstanceOf(UncertainWriteError);
    expect(rejected).toHaveProperty("message", "Choose a venue.");
  });
});

describe("deleteOrganizerEvent", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("routes deletion through the organizer-authorized RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });

    await deleteOrganizerEvent("evt-1");

    expect(mocks.rpc).toHaveBeenCalledWith("organizer_delete_event", {
      p_event_id: "evt-1",
    });
  });
});
