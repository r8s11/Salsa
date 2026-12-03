import { useState } from "react";

/** Copies `origin + path` to the clipboard and flips `copied` for 1.8s. */
export function useShareLink(path: string) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: ignore */
    }
  };

  return { copied, share };
}
