import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { useNotificationBell } from "../hooks/useNotificationBell";
import { describeNotification, notificationAge } from "../model/notification";
import "./NotificationBell.css";

type NotificationBellProps = {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Header bell for signed-in members: unread badge, a popover list and "Mark all read". */
export default function NotificationBell({ userId, open, onOpenChange }: NotificationBellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { unreadCount, items, isLoading, isError, marking, markAllRead, markRead } =
    useNotificationBell(userId, open);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) onOpenChange(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Only pull focus back when it was inside the panel.
      const hadFocus = rootRef.current?.contains(document.activeElement);
      onOpenChange(false);
      if (hadFocus) triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, onOpenChange]);

  const badge = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <div ref={rootRef} className="notification-bell">
      <button
        ref={triggerRef}
        type="button"
        className="notification-bell__trigger"
        aria-expanded={open}
        aria-controls="notification-panel"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        onClick={() => onOpenChange(!open)}
      >
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="notification-bell__badge" aria-hidden="true">
            {badge}
          </span>
        )}
      </button>
      {open && (
        <section
          id="notification-panel"
          className="notification-bell__panel"
          aria-labelledby="notification-panel-title"
        >
          <div className="notification-bell__head">
            <h2 id="notification-panel-title">Notifications</h2>
            {/* aria-disabled, not disabled: a disabled button drops keyboard focus to <body>. */}
            <button
              type="button"
              className="notification-bell__mark-all"
              onClick={() => {
                if (unreadCount > 0 && !marking) markAllRead();
              }}
              aria-disabled={unreadCount === 0 || marking}
            >
              Mark all read
            </button>
          </div>
          {isLoading ? (
            <p className="notification-bell__status">Loading…</p>
          ) : isError ? (
            <p className="notification-bell__status" role="alert">
              We couldn't load your notifications. Try again in a minute.
            </p>
          ) : items.length === 0 ? (
            <p className="notification-bell__status">Nothing here yet.</p>
          ) : (
            <ul className="notification-bell__list">
              {items.map((item) => {
                const { text, href } = describeNotification(item);
                const unread = item.read_at === null;
                const body = (
                  <>
                    <span className="notification-bell__text">
                      {unread && <span className="sr-only">Unread:</span>}
                      {unread && " "}
                      {text}
                    </span>{" "}
                    <time className="notification-bell__time" dateTime={item.created_at}>
                      {notificationAge(item.created_at)}
                    </time>
                  </>
                );
                return (
                  <li key={item.id} className="notification-bell__item" data-unread={unread}>
                    {href ? (
                      <Link
                        to={href}
                        className="notification-bell__row"
                        onClick={() => {
                          if (unread) markRead(item.id);
                          onOpenChange(false);
                        }}
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className="notification-bell__row">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
