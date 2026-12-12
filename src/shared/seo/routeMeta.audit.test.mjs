import { describe, expect, it } from "vitest";
import { publicRoutes, routeMeta } from "../../../scripts/public-routes/public-routes.mjs";

describe("static public route metadata", () => {
  const routes = publicRoutes(routeMeta, routeMeta.prerenderedMetros);

  it("gives each static route a distinct branded title and bounded description", () => {
    const titles = new Map();
    for (const route of routes) {
      expect(route.title?.trim(), route.path).toBeTruthy();
      const title = `${route.title}${routeMeta.titleSuffix}`;
      const description = route.description?.trim() ?? "";
      expect(title.length, route.path).toBeGreaterThanOrEqual(15);
      expect(title.length, route.path).toBeLessThan(60);
      expect(description.length, route.path).toBeGreaterThanOrEqual(40);
      expect(description.length, route.path).toBeLessThan(155);
      const key = title.toLocaleLowerCase("en-US");
      expect(titles.has(key), `${route.path} duplicates ${titles.get(key)}`).toBe(false);
      titles.set(key, route.path);
    }
  });
});
