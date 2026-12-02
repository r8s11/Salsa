import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchMyNotifications,
  fetchUnreadNotificationCount,
  markNotificationsRead,
} from "../api/notificationsRepo";

const POLL_MS = 60_000;

/**
 * The header bell's data. The unread count polls every minute and on window focus
 * while signed in; the list loads only while the panel is open.
 */
export function useNotificationBell(userId: string | undefined, open: boolean) {
  const queryClient = useQueryClient();
  const unread = useQuery({
    queryKey: ["notifications", "unread", userId],
    queryFn: fetchUnreadNotificationCount,
    enabled: !!userId,
    staleTime: 0,
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });
  const list = useQuery({
    queryKey: ["notifications", "list", userId],
    queryFn: () => fetchMyNotifications(),
    enabled: !!userId && open,
    staleTime: 0,
  });
  const mark = useMutation({
    mutationFn: markNotificationsRead,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return {
    unreadCount: unread.data ?? 0,
    items: list.data ?? [],
    isLoading: list.isPending,
    isError: list.isError,
    marking: mark.isPending,
    markAllRead: () => mark.mutate({ all: true }),
    markRead: (id: string) => mark.mutate({ ids: [id] }),
  };
}
