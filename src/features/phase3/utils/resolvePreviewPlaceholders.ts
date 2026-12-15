const TOKEN_PATTERN = /\{([^}]+)\}/g;

/** Replace supplied personalization placeholders with sample values; unknown
 *  placeholders fall back to a clearly labeled sample. */
export function resolvePreviewPlaceholders(text: string, sampleValues?: Record<string, string>): string {
  return text.replace(TOKEN_PATTERN, (_match, token: string) => {
    const value = sampleValues?.[token];
    if (value !== undefined) return value;
    return `[sample: ${token}]`;
  });
}
