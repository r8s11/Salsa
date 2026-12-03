import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InquiryThread } from "../api/inquiryApi";
import type { InquirySide, ProviderMove } from "../model";

/**
 * How one side reaches a thread. Guest, member and desk differ only here;
 * InquiryThread renders all three the same way.
 */
export type InquiryAdapter = {
  side: InquirySide;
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
  // Each read rechecks access on the server; refresh when the tab regains focus, never by polling.
  const thread = useQuery({ queryKey: adapter.key, queryFn: adapter.read, retry: false, staleTime: 0, refetchOnWindowFocus: true });
  const settle = (next: InquiryThread) => {
    queryClient.setQueryData(adapter.key, next);
    for (const key of adapter.related ?? []) void queryClient.invalidateQueries({ queryKey: key });
  };
  const reply = useMutation({ mutationFn: ({ body, clientKey }: { body: string; clientKey: string }) => adapter.reply(body, clientKey), onSuccess: settle });
  const status = useMutation({ mutationFn: (move: ProviderMove) => adapter.setStatus!(move), onSuccess: settle });
  const cancel = useMutation({ mutationFn: () => adapter.cancel!(), onSuccess: settle });
  return { thread, reply, status, cancel };
}
