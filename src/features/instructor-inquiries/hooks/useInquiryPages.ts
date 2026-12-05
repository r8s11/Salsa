import { useInfiniteQuery } from "@tanstack/react-query";
import { INQUIRY_PAGE_SIZE, type PageCursor } from "../api/inquiryRepo";
import type { InquirySummary } from "../model";

/** Newest first, one keyset page at a time; a full page means there may be more. */
const byCreated = (row: InquirySummary): PageCursor => ({ created_at: row.created_at, id: row.id });

/** `cursorOf` picks the keyset a list is ordered by; most lists use created_at. */
export function useInquiryPages(
  key: readonly unknown[],
  fetchPage: (before?: PageCursor) => Promise<InquirySummary[]>,
  cursorOf: (row: InquirySummary) => PageCursor = byCreated,
) {
  return useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as PageCursor | undefined,
    getNextPageParam: (last) => {
      const tail = last[last.length - 1];
      return last.length === INQUIRY_PAGE_SIZE && tail ? cursorOf(tail) : undefined;
    },
    retry: false,
  });
}
