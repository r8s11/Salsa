import type { DeskState } from "../../../components/desk/deskModel";
import type { EventFormDraft } from "../../../features/events/components/EventForm/types";

export type SaveIntent = "draft" | "publish";
export type FlyerRowState =
  | "processing"
  | "ready"
  | "validation-error"
  | "analysis-error"
  | "save-error"
  /** The save request got no verdict; the event may exist. Never resent automatically. */
  | "save-unknown"
  /**
   * The person found the uncertain event in the events list, so its flyer is
   * kept. There is no id to link to, and the upload is never cleaned up.
   */
  | "retained"
  | "skipped"
  | "created";

export type FlyerRow = {
  id: string;
  file: File;
  url: string | null;
  draft: EventFormDraft;
  state: FlyerRowState;
  /**
   * The state skip replaced, so the batch can undo an accidental skip. Cleared
   * when the batch is saved or left; a skipped row keeps its upload meanwhile.
   */
  skippedFrom: FlyerRowState | null;
  analyzed: boolean;
  reviewed: boolean;
  reviewWarnings: string[];
  error: string | null;
  saveIntent: SaveIntent | null;
  savedAs: SaveIntent | null;
  /** Id the server returned for the created event; links exist only when set. */
  eventId: string | null;
};

/**
 * A flyer is only confirmable when it would also save. Checking here, at the
 * moment of confirmation, keeps one incomplete flyer from being discovered at
 * save time — where it used to abort the whole batch.
 */
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Where a created event can be opened. Only rows the server confirmed get one. */
export function rowStatus(row: FlyerRow): { mark: DeskState | null; label: string } {
  switch (row.state) {
    case "processing":
      return { mark: null, label: "Reading" };
    case "validation-error":
      return { mark: "killed", label: "Invalid file" };
    case "analysis-error":
      return { mark: "killed", label: "Analysis failed" };
    case "save-error":
      return { mark: "killed", label: "Save failed" };
    case "save-unknown":
      return { mark: "unset", label: "Not confirmed" };
    case "retained":
      return { mark: "standing", label: "Found in list" };
    case "skipped":
      return { mark: null, label: "Skipped" };
    case "created":
      return row.savedAs === "publish"
        ? { mark: "set", label: "Published" }
        : { mark: "standing", label: "Draft saved" };
    case "ready":
      return row.reviewed
        ? { mark: "set", label: "Confirmed" }
        : { mark: "unset", label: "Needs review" };
  }
}

export function savedEventLink(mode: "host" | "admin", row: FlyerRow): { to: string; label: string } | null {
  if (row.state !== "created" || !row.eventId) return null;
  if (row.savedAs === "publish") return { to: `/events/${row.eventId}`, label: "View event" };
  return mode === "host"
    ? { to: `/host/events/${row.eventId}`, label: "Open draft" }
    : { to: `/admin/events?edit=${row.eventId}`, label: "Open draft" };
}

/** A flyer still waiting on the reviewer: unconfirmed, or failed and recoverable. */
export const needsReview = (row: FlyerRow) =>
  (row.state === "ready" && !row.reviewed) ||
  row.state === "analysis-error" ||
  row.state === "save-error" ||
  row.state === "save-unknown";

/** The next flyer after `id` that needs review, wrapping around the batch. */
export function nextToReview(rows: FlyerRow[], id: string): FlyerRow | undefined {
  const index = rows.findIndex((row) => row.id === id);
  return [...rows.slice(index + 1), ...rows.slice(0, index)].find(needsReview);
}

