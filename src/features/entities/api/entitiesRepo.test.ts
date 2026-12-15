import { describe, expect, it, vi } from "vitest";
import { fetchDirectoryMetros, fetchDjDirectory, fetchEntityDirectory, fetchInstructorTrustLabels } from "./entitiesRepo";

const rpc = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ data: [] as unknown, error: null as { message: string } | null })));
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));

describe("instructor directory reads", () => {
  it("sends lesson criteria to the instructor search with the searched metro's zone", async () => {
    await fetchEntityDirectory({ kind: "instructor", query: "", city: "los-angeles", limit: 24, offset: 0,
      teaching: { audience: "private", level: "beginner", date: "2027-03-16", time: "18:30" } });
    expect(rpc).toHaveBeenLastCalledWith("public_instructor_search", expect.objectContaining({
      p_city: "los-angeles", p_audience: "private", p_level: "beginner", p_style: null, p_accepting: false,
      p_date: "2027-03-16", p_time: "18:30", p_zone: "America/Los_Angeles", p_limit: 24, p_offset: 0,
      p_school: null, p_specialty: null, p_language: null,
    }));
  });

  it("sends school, specialty and language profile filters", async () => {
    await fetchEntityDirectory({ kind: "instructor", city: "boston", limit: 24, offset: 0,
      teaching: { school: "salsa-y-control", specialty: "musician", language: "es" } });
    expect(rpc).toHaveBeenLastCalledWith("public_instructor_search", expect.objectContaining({
      p_city: "boston", p_school: "salsa-y-control", p_specialty: "musician", p_language: "es",
    }));
  });

  it("keeps the existing directory read when no criteria are set", async () => {
    await fetchEntityDirectory({ kind: "instructor", query: "ana", city: "boston", teaching: {} });
    expect(rpc).toHaveBeenLastCalledWith("public_entity_directory", expect.objectContaining({ p_kind: "instructor", p_query: "ana" }));
  });
});

describe("instructor trust labels", () => {
  it("reads one page of labels in a single call and keeps absent labels null", async () => {
    rpc.mockResolvedValueOnce({ data: [{ slug: "ana", control: { state: "owned", label: "Profile managed by its owner", explanation: "…" } }], error: null });
    const rows = await fetchInstructorTrustLabels(["ana", "ana"]);
    expect(rpc).toHaveBeenLastCalledWith("instructor_trust_labels", { p_slugs: ["ana"] });
    expect(rows).toEqual([{
      slug: "ana",
      control: { state: "owned", label: "Profile managed by its owner", explanation: "…" },
      affiliation: null,
      credential: null,
    }]);
  });

  it("asks for nothing when there are no slugs", async () => {
    rpc.mockClear();
    expect(await fetchInstructorTrustLabels([])).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("passes the city to the generic directory and the DJ directory, with borough only for NYC", async () => {
    await fetchEntityDirectory({ kind: "venue", query: "", city: "boston", limit: 24, offset: 0 });
    expect(rpc).toHaveBeenLastCalledWith("public_entity_directory", expect.objectContaining({ p_kind: "venue", p_city: "boston" }));
    await fetchDjDirectory({ metro: "boston", borough: "brooklyn", query: "", upcoming: false, claimed: "", genre: "" }, 24, 0);
    // A borough outside NYC is never sent.
    expect(rpc).toHaveBeenLastCalledWith("public_dj_directory", expect.objectContaining({ p_metro: "boston", p_borough: null }));
    await fetchDjDirectory({ metro: "new-york-city", borough: "brooklyn", query: "", upcoming: false, claimed: "", genre: "" }, 24, 0);
    expect(rpc).toHaveBeenLastCalledWith("public_dj_directory", expect.objectContaining({ p_metro: "new-york-city", p_borough: "brooklyn" }));
  });

  it("asks which metros hold a kind in one call and returns the ones that do", async () => {
    rpc.mockResolvedValueOnce({ data: ["boston", "miami"], error: null });
    const found = await fetchDirectoryMetros("school", ["boston", "miami", "austin"]);
    expect(rpc).toHaveBeenLastCalledWith("public_entity_directory_metros", { p_kind: "school", p_cities: ["boston", "miami", "austin"] });
    expect([...found].sort()).toEqual(["boston", "miami"]);
  });
});
