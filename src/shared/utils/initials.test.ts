import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first letter of up to two whitespace-separated words", () => {
    expect(initials("Sofia Martinez")).toBe("SM");
  });

  it("takes the single initial of a one-word name", () => {
    expect(initials("Roosevelt")).toBe("R");
  });

  it("takes the first character of an email address", () => {
    expect(initials("dancefan@example.com")).toBe("D");
  });

  it("strips a leading @ from a username", () => {
    expect(initials("@sofia")).toBe("S");
  });

  it("returns ? for blank input", () => {
    expect(initials("  ")).toBe("?");
  });

  it("never returns more than two characters", () => {
    expect(initials("Maria Elena Rodriguez Santos")).toHaveLength(2);
  });
});
