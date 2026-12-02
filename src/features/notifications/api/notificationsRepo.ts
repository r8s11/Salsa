import { supabase } from "../../../lib/supabase";
import type { AppNotification } from "../model/notification";

/** Signed-in only: the notification RPCs are granted to authenticated, not anon. */
export async function fetchMyNotifications(limit = 20): Promise<AppNotification[]> {
  const { data, error } = await supabase.rpc("my_notifications", { p_limit: limit });
  if (error) throw new Error(error.message);
  return (data as AppNotification[] | null) ?? [];
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const { data, error } = await supabase.rpc("my_unread_notification_count");
  if (error) throw new Error(error.message);
  return (data as number | null) ?? 0;
}

/** Marks the given ids read, or every unread notification when `all` is set. */
export async function markNotificationsRead(target: { ids: string[] } | { all: true }): Promise<void> {
  const { error } = await supabase.rpc(
    "mark_notifications_read",
    "all" in target ? { p_all: true } : { p_ids: target.ids },
  );
  if (error) throw new Error(error.message);
}
