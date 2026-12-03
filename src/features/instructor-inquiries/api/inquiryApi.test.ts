import { beforeEach, expect, it, vi } from "vitest";
import { supabase } from "../../../lib/supabase";
import { readInquiry, signOutOfInquiry } from "./inquiryApi";
import { readSessionToken, storeSessionToken } from "./guestSession";

vi.mock("../../../lib/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
const invoke = vi.mocked(supabase.functions.invoke);

beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); });

it("clears an expired session without touching another inquiry", async () => {
  storeSessionToken("a", "token-a");
  storeSessionToken("b", "token-b");
  invoke.mockResolvedValue({ data: { status: "invalid" }, error: null });
  await expect(readInquiry("a", "token-a")).rejects.toMatchObject({ code: "invalid" });
  expect(readSessionToken("a")).toBeNull();
  expect(readSessionToken("b")).toBe("token-b");
});

it("clears the signed-out session but preserves a newer replacement token", async () => {
  storeSessionToken("a", "new-token");
  invoke.mockResolvedValue({ data: { status: "ok" }, error: null });
  await signOutOfInquiry("a", "old-token");
  expect(readSessionToken("a")).toBe("new-token");
  await signOutOfInquiry("a", "new-token");
  expect(readSessionToken("a")).toBeNull();
});
