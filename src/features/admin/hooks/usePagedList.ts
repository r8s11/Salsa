import { useCallback, useMemo } from "react";
import { usePageWindow, type ListStateHandle } from "./useListState";
import type { PageWindow, SortDir } from "../model/listState";

interface PagedListOptions<Row, View, Filters, Sort extends { key: string; dir: SortDir }> {
  list: ListStateHandle<View, Filters, Sort>;
  /** Rows after the view/filter/sort pipeline, before paging. */
  rows: Row[];
  /**
   * False while the source query is still loading: an unknown total must not
   * clamp a deep-linked page. Defaults to true (data already in memory).
   */
  ready?: boolean;
}

export interface PagedList<Row, Sort> {
  total: number;
  pageRows: Row[];
  bounds: PageWindow;
  /**
   * Table-header sort: the same key flips direction, a new key starts at
   * `defaultDir` (Events start a new key at the view's own default, others desc).
   */
  toggleSort: (key: Sort extends { key: infer Key } ? Key : never, defaultDir?: SortDir) => void;
}

/**
 * The paging half of an admin list: clamp the requested page against the
 * filtered rows, slice the visible window, and toggle sort. Pages keep their
 * view → filter → sort pipeline; this owns everything after it.
 */
export function usePagedList<Row, View, Filters, Sort extends { key: string; dir: SortDir }>({
  list,
  rows,
  ready = true,
}: PagedListOptions<Row, View, Filters, Sort>): PagedList<Row, Sort> {
  const total = rows.length;
  const bounds = usePageWindow(list, ready ? total : null);
  const pageRows = useMemo(
    () => rows.slice(bounds.offset, bounds.offset + bounds.size),
    [rows, bounds.offset, bounds.size]
  );

  const toggleSort = useCallback(
    (key: Sort["key"], defaultDir: SortDir = "desc") => {
      const { sort } = list.state;
      const dir: SortDir = sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : defaultDir;
      list.change({ sort: { key, dir } as Sort });
    },
    [list]
  );

  return { total, pageRows, bounds, toggleSort };
}
