import { describe, expect, it, vi } from "vitest";
import { navigateWithViewTransition } from "./viewTransition";

describe("navigateWithViewTransition", () => {
  it("navigates exactly once when the browser has no View Transitions", () => {
    // jsdom has no document.startViewTransition: the plain path must still
    // perform the navigation, or the link would do nothing at all.
    const navigate = vi.fn();
    navigateWithViewTransition(navigate, "/host/events/abc");
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/host/events/abc");
  });
});
