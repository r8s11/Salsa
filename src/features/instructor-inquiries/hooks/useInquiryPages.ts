import { useInfiniteQuery } from "@tanstack/react-query";
import { INQUIRY_PAGE_SIZE, type PageCursor } from "../api/inquiryRepo";
import type { InquirySummary } from "../model";

/** Newest first, one keyset page at a time; a full page means there may be more. */
export function useInquiryPages(key: readonly unknown[], fetchPage: (before?: PageCursor) => Promise<InquirySummary[]>) {
  return useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as PageCursor | undefined,
    getNextPageParam: (last) => {
      const tail = last[last.length - 1];
      return last.length === INQUIRY_PAGE_SIZE && tail ? { created_at: tail.created_at, id: tail.id } : undefined;
    },
    retry: false,
  });
}
