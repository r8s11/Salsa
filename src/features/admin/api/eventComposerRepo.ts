import { supabase } from "../../../lib/supabase";
import { createEventRecord } from "../../events/api/eventCreationService";
import type { AdminEventPayload } from "../../events/api/eventsRepo";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * A composer save refused because the event changed since it was loaded
 * (another moderator saved first). The caller keeps the person's edits and
 * offers a reload; nothing was overwritten.
 */
export class ComposerConflictError extends Error {
  /** The version now stored, so the UI can say what changed. */
  readonly currentUpdatedAt: string | null;
  constructor(message: string, currentUpdatedAt: string | null) {
    super(message);
    this.name = "ComposerConflictError";
    this.currentUpdatedAt = currentUpdatedAt;
  }
}

export async function saveComposerEvent(
  id: string | null,
  payload: AdminEventPayload,
  publish: boolean | null,
  requestId?: string,
  /** The `updated_at` the editor loaded; a stale save is refused. */
  expectedUpdatedAt?: string | null
): Promise<string> {
  if (id === null) {
    const created = await createEventRecord({
      channel: "admin-composer",
      payload,
      publish,
      requestId,
    });
    if (typeof created !== "string" || !UUID_PATTERN.test(created)) {
      throw new Error("save_event_with_entities did not return an event UUID");
    }
    return created;
  }
  const { data, error } = await supabase.rpc("save_event_checked", {
    p_event_id: id,
    p_payload: payload,
    p_publish: publish,
    p_expected_updated_at: expectedUpdatedAt ?? null,
  });
  if (error) {
    if (error.code === "40001") {
      const current = /"currentUpdatedAt":\s*"([^"]+)"/.exec(error.details ?? "")?.[1] ?? null;
      throw new ComposerConflictError(error.message, current);
    }
    throw new Error(error.message);
  }
  if (typeof data !== "string" || !UUID_PATTERN.test(data)) {
    throw new Error("save_event_with_entities did not return an event UUID");
  }
  return data;
}

export async function verifyComposerPublication(
  id: string
): Promise<{ id: string; slug: string | null }> {
  const { data, error } = await supabase
    .from("public_events")
    .select("id,slug")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error(`Published event ${id} is not visible in public_events`);
  return { id: data.id, slug: data.slug };
}
