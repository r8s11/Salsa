import { beforeEach, describe, expect, it } from "vitest";
import type { EventFormDraft } from "../../events/components/EventForm/types";
import { clearDraft, DRAFT_MAX_AGE_MS, DRAFT_STORAGE_KEY, loadDraft, saveDraft } from "./draftRecovery";

const defaults = { title: "", city: "boston", dance_styles: [], event_date: "" } as unknown as EventFormDraft;

beforeEach(() => window.localStorage.clear());

describe("draft recovery", () => {
  it("restores the exact values the organizer entered", () => {
    const form = { ...defaults, title: "Friday social", event_date: "2026-12-20", dance_styles: ["salsa-on2"] } as EventFormDraft;
    saveDraft(form, 1_000);
    const restored = loadDraft(defaults, 2_000);
    expect(restored?.form.title).toBe("Friday social");
    expect(restored?.form.event_date).toBe("2026-12-20");
    expect(restored?.form.dance_styles).toEqual(["salsa-on2"]);
    expect(restored?.savedAt).toBe(1_000);
  });

  it("merges over the current defaults so a newer field still has a value", () => {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ savedAt: 1_000, form: { title: "Saved title" } }));
    const restored = loadDraft(defaults, 2_000);
    expect(restored?.form.title).toBe("Saved title");
    expect(restored?.form.city).toBe("boston");
  });

  it("keeps nothing for a blank form and drops the stored draft", () => {
    saveDraft({ ...defaults }, 1_000);
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    expect(loadDraft(defaults, 2_000)).toBeNull();
  });

  it("discards an expired or unreadable draft", () => {
    saveDraft({ ...defaults, title: "Old" }, 1_000);
    expect(loadDraft(defaults, 1_000 + DRAFT_MAX_AGE_MS + 1)).toBeNull();
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    window.localStorage.setItem(DRAFT_STORAGE_KEY, "{not json");
    expect(loadDraft(defaults, 2_000)).toBeNull();
  });

  it("clears the draft after a successful submit", () => {
    saveDraft({ ...defaults, title: "Done" }, 1_000);
    clearDraft();
    expect(loadDraft(defaults, 2_000)).toBeNull();
  });
});
