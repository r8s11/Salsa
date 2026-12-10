import { describe, it, expect, vi, beforeEach } from "vitest";
import { saveInstructor, unsaveInstructor, listSavedInstructors } from "./instructorSavesRepo";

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
