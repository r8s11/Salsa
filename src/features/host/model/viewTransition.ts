/**
 * Navigate through a same-document View Transition when the browser supports
 * it and the person has not asked for reduced motion, so an element shared by
 * the two pages (a row's title and the record's heading, both carrying the
 * same `view-transition-name`) morphs instead of blinking. Everywhere else
 * this is a plain navigation: the transition is an enhancement, never the
 * route change itself.
 *
 * `navigate` must perform the route change synchronously (react-router's
 * declarative `navigate(to)` does). The callback passed to the browser
 * resolves only once the new route has rendered, otherwise the browser would
 * snapshot the old page as the "new" state.
 */
export function navigateWithViewTransition(navigate: (to: string) => void, to: string): void {
  const doc = document as Document & {
    startViewTransition?: (callback: () => Promise<void>) => unknown;
  };
  if (
    typeof doc.startViewTransition !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    navigate(to);
    return;
  }

  const target = new URL(to, window.location.href).pathname;
  const root = document.documentElement;
  root.classList.add("host-view-transition");
  // The class only tunes this transition's motion tokens; taking it off is
  // tied to the update settling (or giving up), never to the navigation.
  const done = () => root.classList.remove("host-view-transition");
  doc.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          observer.disconnect();
          window.clearTimeout(timeout);
          done();
          // One frame so the new route paints before the browser snapshots it.
          requestAnimationFrame(() => resolve());
        };
        const observer = new MutationObserver(() => {
          // The route change is what settles this, not any other repaint.
          if (window.location.pathname === target) finish();
        });
        observer.observe(document.getElementById("root") ?? document.body, {
          childList: true,
          subtree: true,
        });
        // Never hold the page hostage to a route that fails to render.
        const timeout = window.setTimeout(finish, 2000);
        navigate(to);
      })
  );
}
