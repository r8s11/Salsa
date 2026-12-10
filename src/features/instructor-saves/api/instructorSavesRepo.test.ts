import { describe, it, expect, vi, beforeEach } from "vitest";
import { saveInstructor, unsaveInstructor, listSavedInstructors, fetchSavedOpportunities } from "./instructorSavesRepo";

type RpcCall = [string, Record<string, unknown> | undefined];

const calls: RpcCall[] = [];
let resolveValue: unknown = undefined;
let rejectValue: unknown = undefined;
let shouldReject = false;

vi.mock("../../../lib/supabase", () => ({
  supabase: {
    rpc: (fn: string, args?: Record<string, unknown>) => {
      calls.push([fn, args]);
      if (shouldReject) return Promise.reject(rejectValue);
      return Promise.resolve({ data: resolveValue, error: null });
    },
  },
}));

beforeEach(() => {
  calls.length = 0;
  resolveValue = undefined;
  rejectValue = undefined;
  shouldReject = false;
});

describe("saveInstructor", () => {
  it("calls save_instructor with the id", async () => {
    await saveInstructor("instructor-1");
    expect(calls).toEqual([["save_instructor", { p_instructor_id: "instructor-1" }]]);
  });

  it("throws on 42501", async () => {
    shouldReject = true;
    rejectValue = { code: "42501", message: "Sign in to save this instructor." };
    await expect(saveInstructor("instructor-1")).rejects.toThrow(
      "Sign in to save this instructor."
    );
  });
});

describe("unsaveInstructor", () => {
  it("calls unsave_instructor with the id", async () => {
    await unsaveInstructor("instructor-1");
    expect(calls).toEqual([["unsave_instructor", { p_instructor_id: "instructor-1" }]]);
  });
});

describe("listSavedInstructors", () => {
  it("calls list_saved_instructors", async () => {
    resolveValue = [];
    await listSavedInstructors(24, 0);
    expect(calls).toEqual([
      ["list_saved_instructors", { p_limit: 24, p_offset: 0 }],
    ]);
  });
});
describe("fetchSavedOpportunities", () => {
  it("calls saved_instructor_opportunities with limit and offset", async () => {
    resolveValue = [];
    await fetchSavedOpportunities(24, 0);
    expect(calls).toEqual([
      ["saved_instructor_opportunities", { p_limit: 24, p_offset: 0 }],
    ]);
  });

  it("returns mapped opportunities", async () => {
    resolveValue = [
      {
        event_id: "event-1",
        title: "Salsa Basics",
        slug: "salsa-basics",
        occurrence_date: "2027-01-15",
        instructor_id: "instr-1",
        instructor_name: "Mia Rivera",
        instructor_slug: "mia-rivera",
        school: { id: "sch-1", name: "Salsa Studio", slug: "salsa-studio" },
        venue: null,
        price_state: "amount",
        price_amount: 25,
        currency: "USD",
      },
    ];
    const result = await fetchSavedOpportunities();
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Salsa Basics");
    expect(result[0].price_state).toBe("amount");
  });
});
