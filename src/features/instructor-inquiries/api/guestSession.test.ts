import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllSessionTokens,
  clearSessionToken,
  readSessionToken,
  storeSessionToken,
} from "./guestSession";

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("guestSession", () => {
  it("keeps each inquiry token separate and clears only the requested one", () => {
    storeSessionToken("a", "token-a");
    storeSessionToken("b", "token-b");

    expect(readSessionToken("a")).toBe("token-a");
    expect(readSessionToken("b")).toBe("token-b");

    clearSessionToken("a");

    expect(readSessionToken("a")).toBeNull();
    expect(readSessionToken("b")).toBe("token-b");
  });

  it("clears every inquiry session", () => {
    storeSessionToken("a", "token-a");
    storeSessionToken("b", "token-b");

    clearAllSessionTokens();

    expect(window.sessionStorage.length).toBe(0);
  });
});