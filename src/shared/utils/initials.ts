/**
 * Up to two initials for any name shown in an avatar. Strips a leading "@"
 * (username fallback), takes the first character of at most the first two
 * whitespace-separated words, uppercased. Returns "?" for blank input.
 */
export function initials(source: string): string {
  const trimmed = source.trim().replace(/^@/, "").trim();
  if (!trimmed) return "?";
  return trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("") || "?";
}
