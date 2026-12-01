/**
 * The signup confirmation email links to /auth/confirm with a single-use
 * token hash. An inline script in index.html moves that token out of the
 * address bar into this tab's sessionStorage before analytics or any
 * third-party script can read the URL. The confirmation page reads it back
 * from here, or from the URL itself if that script did not run.
 */
export const CONFIRM_LINK_STORAGE_KEY = "salsasegura-auth-confirm-link";

export type ConfirmLink = {
  tokenHash: string | null;
  type: string | null;
  next: string | null;
};

const EMPTY: ConfirmLink = { tokenHash: null, type: null, next: null };

function fromParams(params: URLSearchParams): ConfirmLink | null {
  const tokenHash = params.get("token_hash");
  return tokenHash ? { tokenHash, type: params.get("type"), next: params.get("next") } : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** The link in the current URL (query or fragment), else the one index.html stored. */
export function readConfirmLink(search: string, hash: string): ConfirmLink {
  const fromUrl =
    fromParams(new URLSearchParams(search)) ??
    fromParams(new URLSearchParams(hash.replace(/^#/, "")));
  if (fromUrl) return fromUrl;
  try {
    const stored: unknown = JSON.parse(
      window.sessionStorage.getItem(CONFIRM_LINK_STORAGE_KEY) ?? "null"
    );
    if (stored && typeof stored === "object") {
      const record = stored as Record<string, unknown>;
      const tokenHash = text(record.token_hash);
      if (tokenHash) return { tokenHash, type: text(record.type), next: text(record.next) };
    }
  } catch {
    // Storage unavailable or corrupted: treat as no link.
  }
  return EMPTY;
}

/** Forget the stored link once a confirmation attempt has finished. */
export function clearConfirmLink(): void {
  try {
    window.sessionStorage.removeItem(CONFIRM_LINK_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing was stored.
  }
}
