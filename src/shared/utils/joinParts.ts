/** Joins the non-empty parts with the app's middot separator: "Salsa · Boston". */
export function joinParts(parts: ReadonlyArray<string | null | undefined | false>): string {
  return parts.filter((part): part is string => Boolean(part)).join(" · ");
}
