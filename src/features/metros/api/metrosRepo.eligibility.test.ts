import { describe, expect, it, vi } from "vitest";
import { fetchActiveLocations, fetchActiveMetros } from "../api/metrosRepo";
import { supabase } from "../../../lib/supabase";

vi.mock("../../../lib/supabase", () => ({ supabase: { from: vi.fn() } }));

// Session 470: a city can exist, hold public entities, or hold active
// discoverable content. Only the last is an active discovery destination, and
// these tests pin that an empty or inactive location never reaches the list.

// Matches both read shapes: fetchActiveMetros ends in .order(), and
// fetchActiveLocations awaits .select() directly.
function queryReturning(rows: unknown[]) {
  const result = { data: rows, error: null };
  const chain = { select: vi.fn() };
  chain.select.mockReturnValue({ order: vi.fn().mockResolvedValue(result), then: (ok: (v: unknown) => unknown) => ok(result) });
  return { chain };
}

describe("active discovery destinations", () => {
  it("reads the active metro projection, never the raw metro list", async () => {
    const rows = [
      { slug: "boston", name: "Boston", state_region: "MA", country_code: "US", latitude: null, longitude: null, upcoming_event_count: 3, next_event_at: "2099-01-01T00:00:00Z" },
    ];
    const { chain } = queryReturning(rows);
    vi.mocked(supabase.from).mockReturnValue(chain as never);
    const metros = await fetchActiveMetros();
    expect(supabase.from).toHaveBeenCalledWith("public_active_metros");
    expect(metros.map((metro) => metro.slug)).toEqual(["boston"]);
  });

  it("offers no destination when the projection is empty", async () => {
    const { chain } = queryReturning([]);
    vi.mocked(supabase.from).mockReturnValue(chain as never);
    expect(await fetchActiveMetros()).toEqual([]);
    expect(await fetchActiveLocations()).toEqual([]);
  });

  it("keeps borough and neighbourhood inventory from the active location projection", async () => {
    const { chain } = queryReturning([
      { city: "new-york-city", sublocation: "brooklyn", neighborhood: "bushwick", upcoming_event_count: 2 },
    ]);
    vi.mocked(supabase.from).mockReturnValue(chain as never);
    const locations = await fetchActiveLocations();
    expect(supabase.from).toHaveBeenCalledWith("public_active_locations");
    expect(locations).toEqual([
      { city: "new-york-city", subLocation: "brooklyn", neighborhood: "bushwick", upcomingEventCount: 2 },
    ]);
  });
});
