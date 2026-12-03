const PREFIX = "salsasegura-inquiry-session:";

function key(inquiryId: string): string {
  return `${PREFIX}${inquiryId}`;
}

/** The opaque guest session token for one inquiry, or null when absent. */
export function readSessionToken(inquiryId: string): string | null {
  try {
    return window.sessionStorage.getItem(key(inquiryId));
  } catch {
    return null;
  }
}

/** Store a token only after the exchange succeeds. */
export function storeSessionToken(inquiryId: string, token: string): void {
  try {
    window.sessionStorage.setItem(key(inquiryId), token);
  } catch {
    // Storage unavailable: the caller sees the next request fail as expired.
  }
}

/** Clear one inquiry's session on sign out or an expired-session response. */
export function clearSessionToken(inquiryId: string): void {
  try {
    window.sessionStorage.removeItem(key(inquiryId));
  } catch {
    // Storage unavailable: nothing was stored.
  }
}

/** Clear every guest inquiry session in this tab. */
export function clearAllSessionTokens(): void {
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const item = window.sessionStorage.key(index);
      if (item?.startsWith(PREFIX)) keys.push(item);
    }
    for (const item of keys) window.sessionStorage.removeItem(item);
  } catch {
    // Storage unavailable: nothing was stored.
  }
}