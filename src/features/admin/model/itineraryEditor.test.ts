import { expect, it } from "vitest";
import { itineraryEditorReducer, newDraft } from "./itineraryEditor";

it("demotes only the previous featured pick on the same dance night", () => {
  const draft = newDraft("boston");
  const nightOf = (id: string) => id === "third" ? "saturday" : "friday";
  const result = ["first", "third", "second"].reduce(
    (state, eventId) => itineraryEditorReducer(state, { type: "add", eventId, role: "featured", nightOf }),
    { draft, pristine: draft },
  );
  expect(result.draft.items).toMatchObject([
    { eventId: "first", role: "alternative", position: 1 },
    { eventId: "third", role: "featured", position: 0 },
    { eventId: "second", role: "featured", position: 0 },
  ]);
  expect(draft.items).toEqual([]);
});

it("keeps unsaved edits on hydration and advances the saved baseline", () => {
  const pristine = newDraft("boston");
  const draft = { ...pristine, title: "Local edit" };
  const remote = { ...pristine, title: "Server update" };
  const state = itineraryEditorReducer({ draft, pristine }, { type: "hydrate", draft: remote });
  expect(state.draft).toBe(draft);
  expect(state.pristine).toBe(remote);
  const saved = itineraryEditorReducer(state, { type: "saved", id: "guide" });
  expect(saved.pristine).toBe(saved.draft);
  expect(saved.draft).toMatchObject({ title: "Local edit", id: "guide" });
});
