import { describe, expect, it } from "vitest";
import { eventFlyerList, flyerInUseElsewhere, flyerPayload, normalizeFlyerUrls } from "./eventFlyers";

const shared = "https://cdn.example.com/shared.png";
const own = "https://cdn.example.com/own.png";

describe("flyer reference counting", () => {
  it("keeps a shared object while a sibling event still shows it", () => {
    const sibling = { id: "sibling", image_urls: [shared] };
    expect(flyerInUseElsewhere(shared, "editing", [sibling])).toBe(true);
  });

  it("allows deletion when only the edited event shows it", () => {
    const edited = { id: "editing", image_urls: [shared, own] };
    expect(flyerInUseElsewhere(shared, "editing", [edited])).toBe(false);
  });

  it("keeps an object the series still shows, even with no sibling loaded", () => {
    // The sibling event may not be in the loaded list; the series keeps the object.
    expect(flyerInUseElsewhere(shared, "editing", [], shared)).toBe(true);
  });

  it("reads the legacy single flyer as part of the list", () => {
    expect(eventFlyerList({ image_url: shared, image_urls: [] })).toEqual([shared]);
    expect(flyerInUseElsewhere(shared, "editing", [{ id: "other", image_url: shared }])).toBe(true);
  });

  it("keeps the primary and list in step when a flyer is replaced", () => {
    expect(flyerPayload([own, shared])).toEqual({ image_url: own, image_urls: [own, shared] });
    expect(flyerPayload([])).toEqual({ image_url: null, image_urls: null });
  });

  it("never exceeds the per-event maximum and drops duplicates", () => {
    const urls = normalizeFlyerUrls([shared, shared, own, "a", "b", "c", "d"]);
    expect(urls).toHaveLength(5);
    expect(urls[0]).toBe(shared);
    expect(urls[1]).toBe(own);
  });
});
