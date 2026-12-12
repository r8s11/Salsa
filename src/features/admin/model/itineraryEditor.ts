import "temporal-polyfill/global";
import type { IsoWeekday, ItineraryDraft, ItineraryItem, ItineraryItemRole } from "../../itineraries/model/types";
import { defaultWeekStart, itineraryTimeZone, weekStartFor } from "../../itineraries/model/week";

export type NightOf = (eventId: string) => string | null;
type Words = "title" | "description" | "recommendations";
type Action =
  | { type: "saved"; id: string }
  | { type: "hydrate"; draft: ItineraryDraft }
  | { type: "words"; field: Words; value: string }
  | { type: "city"; city: string }
  | { type: "week"; date: string }
  | { type: "add"; eventId: string; role: ItineraryItemRole; nightOf: NightOf }
  | { type: "toggleFeatured"; eventId: string; nightOf: NightOf }
  | { type: "move"; eventId: string; offset: -1 | 1; nightOf: NightOf }
  | { type: "note"; eventId: string; note: string }
  | { type: "remove"; eventId: string; nightOf: NightOf }
  | { type: "unfeatured"; weekday: IsoWeekday; on: boolean };

interface EditorState {
  draft: ItineraryDraft;
  /** The last saved draft; any difference is an unsaved change. */
  pristine: ItineraryDraft;
}

/** Per night: the featured pick at 0, then the alternatives in their rank order. */
function renumber(items: ItineraryItem[], nightOf: NightOf): ItineraryItem[] {
  const nights = new Map<string | null, ItineraryItem[]>();
  for (const item of items) {
    const key = nightOf(item.eventId);
    const night = nights.get(key);
    if (night) night.push(item);
    else nights.set(key, [item]);
  }
  const positions = new Map<string, number>();
  for (const night of nights.values()) {
    night
      .sort((a, b) => Number(b.role === "featured") - Number(a.role === "featured") || a.position - b.position)
      .forEach((item, index) => positions.set(item.eventId, index));
  }
  return items.map((item) => ({ ...item, position: positions.get(item.eventId)! }));
}

/** Featuring an event demotes the night's previous featured pick to an alternative. */
function feature(items: ItineraryItem[], eventId: string, nightOf: NightOf): ItineraryItem[] {
  const night = nightOf(eventId);
  return items.map((item) =>
    item.eventId === eventId
      ? { ...item, role: "featured" }
      : item.role === "featured" && nightOf(item.eventId) === night
        ? { ...item, role: "alternative" }
        : item
  );
}

function editItems(items: ItineraryItem[], action: Action): ItineraryItem[] {
  switch (action.type) {
    case "add": {
      const added = [...items, { eventId: action.eventId, role: "alternative" as const, position: Infinity, note: null }];
      return renumber(action.role === "featured" ? feature(added, action.eventId, action.nightOf) : added, action.nightOf);
    }
    case "toggleFeatured": {
      const featured = items.find((item) => item.eventId === action.eventId)?.role === "featured";
      const next = featured
        ? items.map((item) => (item.eventId === action.eventId ? { ...item, role: "alternative" as const } : item))
        : feature(items, action.eventId, action.nightOf);
      return renumber(next, action.nightOf);
    }
    case "move": {
      const night = action.nightOf(action.eventId);
      const ranked = items
        .filter((item) => item.role === "alternative" && action.nightOf(item.eventId) === night)
        .sort((a, b) => a.position - b.position);
      const at = ranked.findIndex((item) => item.eventId === action.eventId);
      const other = ranked[at + action.offset];
      if (!other) return items;
      const moved = ranked[at];
      return items.map((item) =>
        item.eventId === moved.eventId
          ? { ...item, position: other.position }
          : item.eventId === other.eventId
            ? { ...item, position: moved.position }
            : item
      );
    }
    case "note":
      return items.map((item) => (item.eventId === action.eventId ? { ...item, note: action.note || null } : item));
    case "remove":
      return renumber(items.filter((item) => item.eventId !== action.eventId), action.nightOf);
    default:
      return items;
  }
}

export function itineraryEditorReducer(state: EditorState, action: Action): EditorState {
  const draft = state.draft;
  switch (action.type) {
    case "hydrate":
      return {
        draft: JSON.stringify(draft) === JSON.stringify(state.pristine) ? action.draft : draft,
        pristine: action.draft,
      };
    case "saved": {
      const saved = { ...draft, id: action.id };
      return { draft: saved, pristine: saved };
    }
    case "words":
      return { ...state, draft: { ...draft, [action.field]: action.field === "title" ? action.value : action.value || null } };
    case "city":
      return { ...state, draft: { ...draft, city: action.city, timeZone: itineraryTimeZone(action.city) } };
    case "week": {
      const weekStart = weekStartFor(action.date);
      return weekStart ? { ...state, draft: { ...draft, weekStart } } : state;
    }
    case "unfeatured": {
      const days = draft.unfeaturedDays.filter((day) => day !== action.weekday);
      return { ...state, draft: { ...draft, unfeaturedDays: action.on ? [...days, action.weekday].sort() : days } };
    }
    default:
      return { ...state, draft: { ...draft, items: editItems(draft.items, action) } };
  }
}

export function newDraft(city: string): ItineraryDraft {
  const timeZone = itineraryTimeZone(city);
  return {
    id: null,
    city,
    weekStart: defaultWeekStart(Temporal.Now.instant(), timeZone),
    timeZone,
    title: "",
    description: null,
    recommendations: null,
    unfeaturedDays: [],
    items: [],
  };
}
