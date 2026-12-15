import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HomePage from "./HomePage";

vi.mock("../contexts/useCity", () => ({ useCity: () => ({ calendarPath: "/calendar" }) }));
vi.mock("../features/metros/hooks/useMetros", () => ({
  useMetroName: () => (slug: string) => (slug === "boston" ? "Boston" : null),
}));
// The sections below the metadata are other sessions' surfaces.
vi.mock("../components/marketing/Hero", () => ({ default: () => null }));
vi.mock("../components/marketing/FirstNight", () => ({ default: () => null }));
vi.mock("../components/marketing/WeekendPicks", () => ({ default: () => null }));
vi.mock("../features/events/components/Events", () => ({ default: () => null }));
vi.mock("../components/marketing/MetroEntityStrip", () => ({ default: () => null }));

function meta(selector: string): Element | null {
  return document.head.querySelector(selector);
}

function breadcrumb(): { "@type": string; itemListElement: Array<{ name: string; item: string }> } | null {
  const script = document.getElementById("metro-breadcrumb-data");
  return script ? JSON.parse(script.textContent ?? "null") : null;
}

beforeEach(() => {
  document.head.innerHTML = "";
});

afterEach(() => {
  cleanup();
});

it("gives a metro page its canonical city URL, its title, and a breadcrumb to the city", () => {
  render(<MemoryRouter><HomePage metro="boston" indexable /></MemoryRouter>);
  expect(document.title).toContain("Boston");
  expect(meta('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/events\/boston$/);
  // An active metro is indexable: the tag says so explicitly.
  expect(meta('meta[name="robots"]')?.getAttribute("content")).toBe("index, follow");
  const data = breadcrumb();
  expect(data?.["@type"]).toBe("BreadcrumbList");
  expect(data?.itemListElement.map((item) => item.name)).toEqual(["Home", "Boston"]);
  expect(data?.itemListElement[1].item).toMatch(/\/events\/boston$/);
});

it("marks an inactive metro noindex and still canonicalises it to one URL", () => {
  render(<MemoryRouter><HomePage metro="boston" indexable={false} /></MemoryRouter>);
  expect(meta('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, follow");
  expect(meta('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/events\/boston$/);
});

it("writes no breadcrumb on the plain homepage", () => {
  render(<MemoryRouter><HomePage /></MemoryRouter>);
  expect(breadcrumb()).toBeNull();
  expect(meta('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/$/);
});
