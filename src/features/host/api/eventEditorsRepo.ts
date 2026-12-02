import { supabase } from "../../../lib/supabase";
import type { DatabaseEvent } from "../../events/model/types";
import { projectEventTaxonomy } from "../../events/api/eventsRepo";

/** A member the poster allowed to edit one event. Not a lineup credit. */
export interface EventEditor {
  user_id: string;
  username: string | null;
  display_name: string | null;
  granted_at: string;
}

/** Editors of an event the caller posted; the server refuses anyone else. */
export async function listEventEditors(eventId: string): Promise<EventEditor[]> {
  const { data, error } = await supabase.rpc("event_editors_list", { p_event_id: eventId });
  if (error) throw new Error(error.message);
  return (data ?? []) as EventEditor[];
}

export async function grantEventEditor(eventId: string, username: string): Promise<void> {
  const { error } = await supabase.rpc("event_editor_grant", {
    p_event_id: eventId,
    p_username: username,
  });
  if (error) throw new Error(error.message);
}

export async function revokeEventEditor(eventId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc("event_editor_revoke", {
    p_event_id: eventId,
    p_user_id: userId,
  });
  if (error) throw new Error(error.message);
}

/** Published events another member's poster granted the caller edit access to. */
export async function fetchMySharedEvents(): Promise<DatabaseEvent[]> {
  const { data, error } = await supabase.rpc("member_shared_events");
  if (error) throw new Error(error.message);
  return projectEventTaxonomy((data ?? []) as Parameters<typeof projectEventTaxonomy>[0]);
}
