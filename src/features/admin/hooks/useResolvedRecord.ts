import { useMemo } from "react";

/**
 * Detail pages open either from a list (the row is already in the directory
 * query's cache) or directly by URL. Prefer the single-record query and fall
 * back to the directory result, so opening by link costs no extra fetch.
 *
 * The two sources may be different row shapes (a venue detail row and a
 * venue directory row); the result is their union.
 */
export function useResolvedRecord<
  RecordType extends { id: string },
  DirectoryType extends { id: string } = RecordType,
>(
  record: RecordType | null | undefined,
  directory: readonly DirectoryType[] | undefined,
  id: string | undefined
): RecordType | DirectoryType | null {
  return useMemo(() => {
    if (record) return record;
    if (!directory || !id) return null;
    return directory.find((candidate) => candidate.id === id) ?? null;
  }, [record, directory, id]);
}
