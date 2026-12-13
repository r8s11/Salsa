import { useEffect, useRef, useState } from "react";
import { canonicalUrl } from "@/utils/seo";
import { tagShareUrl } from "@/shared/analytics/attribution";

export type ShareState = "idle" | "shared" | "copied" | "failed";

/** The pill label while a share is in flight or done. */
export function shareLabel(state: ShareState): string {
  if (state === "idle") return "Share";
  return state === "shared" ? "Shared" : "Link copied";
}

/** The live-region sentence after a share; empty until something happened. */
export function shareStatusText(state: ShareState): string {
  if (state === "failed") return "Sharing failed. Copy the address from the bar instead.";
  if (state === "copied") return "Link copied.";
  if (state === "shared") return "Shared.";
  return "";
}

/**
 * Shares the canonical profile URL built from `path`, never window.location,
 * so a query string or a preview address is never shared. Uses the native share
 * sheet where present and the clipboard otherwise; failure is stated, not swallowed.
 */
export function useShareLink(path: string, title?: string) {
  const [state, setState] = useState<ShareState>("idle");
  const timer = useRef<number | undefined>(undefined);
  const copied = state === "copied" || state === "shared";
  const content = path.split("/").filter(Boolean).pop() ?? "";
  const url = tagShareUrl(canonicalUrl(path), {
    medium: "share",
    source: "profile",
    campaign: "profile",
    content,
  });

  // Leaving the page before the label resets must not set state on a gone component.
  useEffect(() => () => window.clearTimeout(timer.current), []);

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
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };

  return { copied, state, url, share };
}
