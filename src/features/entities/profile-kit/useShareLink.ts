import { useState } from "react";
import { canonicalUrl } from "../../../utils/seo";

export type ShareState = "idle" | "shared" | "copied" | "failed";

/**
 * Shares the canonical profile URL built from `path`, never window.location,
 * so a query string or a preview address is never shared. Uses the native share
 * sheet where present and the clipboard otherwise; failure is stated, not swallowed.
 */
export function useShareLink(path: string, title?: string) {
  const [state, setState] = useState<ShareState>("idle");
  const copied = state === "copied" || state === "shared";
  const url = canonicalUrl(path);

  const share = async () => {
    setState("idle");
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ url, ...(title ? { title } : {}) });
        setState("shared");
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setState("copied");
      } else {
        setState("failed");
        return;
      }
    } catch (error) {
      // Dismissing the share sheet is not a failure worth reporting.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setState("failed");
      return;
    }
    window.setTimeout(() => setState("idle"), 1800);
  };

  return { copied, state, url, share };
}
