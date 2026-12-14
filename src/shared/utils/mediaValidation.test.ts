import { describe, expect, it } from "vitest";
import { validateImageFile, validateImageFileError } from "./mediaValidation";

describe("shared media validation", () => {
  it("accepts JPEG, PNG and WebP files under the size limit", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      const result = validateImageFile(new File(["x"], "a." + type.split("/")[1], { type }));
      expect(result.valid).toBe(true);
      expect(result.error).toBeNull();
    }
  });

  it("rejects unsupported MIME types", () => {
    const result = validateImageFile(new File(["x"], "a.gif", { type: "image/gif" }));
    expect(result.valid).toBe(false);
    expect(result.error).toBe("Choose a JPEG, PNG, or WebP image.");
  });

  it("rejects oversized files", () => {
    const result = validateImageFile(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "a.png", { type: "image/png" })
    );
    expect(result.valid).toBe(false);
    expect(result.error).toBe("Image must be 5 MB or smaller.");
  });

  it("accepts files exactly at the size limit", () => {
    const result = validateImageFile(
      new File([new Uint8Array(5 * 1024 * 1024)], "a.png", { type: "image/png" })
    );
    expect(result.valid).toBe(true);
    expect(result.error).toBeNull();
  });

  it("validateImageFileError returns error string or null", () => {
    expect(validateImageFileError(new File(["x"], "a.gif", { type: "image/gif" }))).toBe(
      "Choose a JPEG, PNG, or WebP image."
    );
    expect(
      validateImageFileError(new File(["x"], "a.png", { type: "image/png" }))
    ).toBeNull();
  });
});
