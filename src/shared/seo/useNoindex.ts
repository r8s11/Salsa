import { useEffect } from "react";

/**
 * Keeps the mounted route out of search results. Private and per-user pages
 * (sign-in, account, host and admin areas) all render under the same
 * indexable shell, so each one marks itself noindex while it is on screen and
 * restores the previous directive on the way out.
 */
export function useNoindex() {
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previous = existing?.getAttribute("content") ?? null;
    const meta = existing ?? document.createElement("meta");
    if (!existing) {
      meta.setAttribute("name", "robots");
      document.head.append(meta);
    }
    meta.content = "noindex, follow";
    return () => {
      if (previous !== null) meta.content = previous;
      else if (existing) existing.removeAttribute("content");
      else meta.remove();
    };
  }, []);
}
