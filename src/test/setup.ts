import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// jsdom exposes scrollTo but does not implement viewport scrolling.
// Keep this test-only; individual tests can assert or override the mock.
window.scrollTo = vi.fn();

// jsdom does not implement element scrolling either; AdminViewTabs keeps the
// selected tab in view with scrollIntoView. No-op keeps effects mount-safe.
if (typeof Element.prototype.scrollIntoView !== "function") {
  Element.prototype.scrollIntoView = vi.fn();
}

// jsdom has no ResizeObserver; directory form fields may observe their box with one.
// A no-op observer keeps mount effects safe without simulating layout.
if (typeof window.ResizeObserver !== "function") {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

// jsdom 28 + Node >=25 leaves window.localStorage/sessionStorage undefined
// (Node's experimental webstorage requires --localstorage-file). Component
// code reads/writes localStorage on mount (CityContext, AdminLayout), so the
// storage APIs are polyfilled when the environment does not provide them.
function polyfillWebStorage(prop: "localStorage" | "sessionStorage") {
  if (typeof window === "undefined" || window[prop] !== undefined) return;
  let store = new Map<string, string>();
  Object.defineProperty(window, prop, {
    configurable: true,
    writable: true,
    value: {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      removeItem: (key: string) => store.delete(key),
      setItem: (key: string, value: string) => store.set(key, String(value)),
    },
  });
}
polyfillWebStorage("localStorage");
polyfillWebStorage("sessionStorage");

// jsdom has no media-query evaluator. Install before component imports so
// GSAP/ScrollTrigger can register; media-sensitive tests can override it.
if (typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => {
      const target = new EventTarget();
      return Object.assign(target, {
        matches: false,
        media: query,
        onchange: null,
        addListener: (listener: MediaQueryList["onchange"]) =>
          target.addEventListener("change", listener as globalThis.EventListener | null),
        removeListener: (listener: MediaQueryList["onchange"]) =>
          target.removeEventListener("change", listener as globalThis.EventListener | null),
      });
    },
  });
}

// jsdom has HTMLDialogElement but no modal behaviour. Model only what components
// rely on: showModal opens, close closes and fires "close".
if (typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal !== "function") {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement, returnValue?: string) {
    if (!this.hasAttribute("open")) return;
    if (returnValue !== undefined) this.returnValue = returnValue;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}
