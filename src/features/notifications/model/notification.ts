import { publicEntityPath, workspacePath } from "../../workspaces/model";

export type NotificationType =
  | "dj_new_follower"
  | "dj_guestbook_comment"
  | "dj_booking_inquiry"
  | "followed_dj_upcoming";

/** One row from `my_notifications`. `dj` is null once the page is archived; `actor` is null for private members. */
export type AppNotification = {
  id: string;
  type: NotificationType;
  count: number;
  subject_id: string | null;
  created_at: string;
  read_at: string | null;
  awaiting_approval: boolean;
  dj: { id: string; slug: string; name: string } | null;
  actor: { name: string; slug: string } | null;
};

/** What the bell shows for one notification and where it leads (null when the DJ page is gone). */
export function describeNotification(n: AppNotification): { text: string; href: string | null } {
  const dj = n.dj?.name ?? "your DJ page";
  const who = n.actor?.name ?? "A member";
  switch (n.type) {
    case "dj_new_follower":
      return {
        text: n.count > 1 ? `${n.count} new followers on ${dj}` : `${who} followed ${dj}`,
        href: n.dj ? `${publicEntityPath("dj", n.dj.slug)}#dj-followers` : null,
      };
    case "dj_guestbook_comment":
      return {
        text: n.awaiting_approval
          ? `${who} left a comment on ${dj}. It is waiting for your approval.`
          : `${who} left a comment on ${dj}`,
        href: n.dj ? workspacePath("dj", n.dj.id, "guestbook") : null,
      };
    case "dj_booking_inquiry":
      return {
        text: `New booking inquiry for ${dj}`,
        href: n.dj ? workspacePath("dj", n.dj.id, "bookings") : null,
      };
    case "followed_dj_upcoming":
      return {
        text: `${dj} plays soon`,
        href: n.dj ? publicEntityPath("dj", n.dj.slug) : null,
      };
  }
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "just now", "5 minutes ago", "yesterday", "3 days ago". */
export function notificationAge(iso: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
  if (minutes > -1) return "just now";
  if (minutes > -60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}
