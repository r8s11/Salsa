import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isInquiryUnavailable } from "../api/inquiryRepo";
import type { InquiryThread } from "../api/inquiryApi";
import type { InquirySide, ProviderMove, ProviderRole } from "../model";

/**
 * How one side reaches a thread. Guest, member, desk and delegate differ only
 * here; InquiryThread renders all of them the same way.
 */
export type InquiryAdapter = {
  side: InquirySide;
  /** Provider side only: a delegate gets accept and decline, never complete or cancel. */
  providerRole?: ProviderRole;
  /** React Query key for this thread on this side. */
  key: readonly unknown[];
  read: () => Promise<InquiryThread>;
  reply: (body: string, clientKey: string) => Promise<InquiryThread>;
  setStatus?: (status: ProviderMove) => Promise<InquiryThread>;
  cancel?: () => Promise<InquiryThread>;
  /** Query keys to refresh after any change, such as the list the thread came from. */
  related?: readonly (readonly unknown[])[];
};

export function useInquiryConversation(adapter: InquiryAdapter) {
  const queryClient = useQueryClient();
  // Once the server says the thread is unavailable (revoked, reassigned, never ours),
  // nothing of it stays in memory and it is not asked for again on this screen.
  const [gone, setGone] = useState(false);
  const refreshRelated = () => {
    for (const key of adapter.related ?? []) void queryClient.invalidateQueries({ queryKey: key });
  };
  const forget = (error: unknown) => {
    if (!isInquiryUnavailable(error) || gone) return;
    setGone(true);
    queryClient.removeQueries({ queryKey: adapter.key, exact: true });
    refreshRelated();
  };
  // Each read rechecks access on the server; refresh when the tab regains focus, never by polling.
  const thread = useQuery({
    queryKey: adapter.key,
    queryFn: async () => {
      try {
        return await adapter.read();
      } catch (error) {
        forget(error);
        throw error;
      }
    },
    enabled: !gone,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const settle = (next: InquiryThread) => {
    queryClient.setQueryData(adapter.key, next);
    refreshRelated();
  };
  const reply = useMutation({ mutationFn: ({ body, clientKey }: { body: string; clientKey: string }) => adapter.reply(body, clientKey), onSuccess: settle, onError: forget });
  const status = useMutation({ mutationFn: (move: ProviderMove) => adapter.setStatus!(move), onSuccess: settle, onError: forget });
  const cancel = useMutation({ mutationFn: () => adapter.cancel!(), onSuccess: settle, onError: forget });
  return { thread, reply, status, cancel, gone };
}
