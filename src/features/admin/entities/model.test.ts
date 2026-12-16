import { describe, expect, it } from "vitest";
import { buildEntityForm, entityAdminPath, entityPayload, findEntityDuplicates, slugPreview, validateEntityForm, type AdminEntityRow } from "./model";

describe("entityAdminPath", () => {
  it("uses the singular series route and the organizers route", () => {
    expect(entityAdminPath("series")).toBe("/admin/series");
    expect(entityAdminPath("organizer")).toBe("/admin/organizers");
    expect(entityAdminPath("school")).toBe("/admin/schools");
  });
});

const baseRow = (kind: AdminEntityRow["kind"]): AdminEntityRow => ({
  id: `${kind}-id`,
  kind,
  name: "Name",
  slug: "stable-slug",
  status: "active",
  description: null,
  image_url: null,
  city: "boston",
  website: null,
  instagram: null,
  quality_issues: [],
  linked_events: [],
});

describe("entityPayload", () => {
  it("keeps Series defaults as explicit entity links and preserves its editable fields", () => {
    const form = buildEntityForm({ ...baseRow("series"), venue_id: "venue-id", organizer_id: "organizer-id", image_url: "https://example.test/series.png" });
    expect(entityPayload("series", form)).toMatchObject({
      name: "Name", slug: "stable-slug", status: "active", city: "boston",
      venue_id: "venue-id", organizer_id: "organizer-id", image_url: "https://example.test/series.png",
    });
  });

  it("maps organizer fields without emitting membership or account mutations", () => {
    const payload = entityPayload("organizer", { ...buildEntityForm(baseRow("organizer")), category: "promoter", image_url: "https://example.test/logo.png" });
    expect(payload).toMatchObject({ category: "promoter", image_url: "https://example.test/logo.png" });
    expect(payload).not.toHaveProperty("members");
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("user_id");
  });

  it("maps school and instructor description and image metadata", () => {
    const school = entityPayload("school", {
      ...buildEntityForm(baseRow("school")),
      city: "Brooklyn",
      metro_slug: "new-york-city",
      borough: "brooklyn",
      address: "10 Main St",
      phone: "555-0100",
      description: "Weekly classes",
      image_url: "https://example.test/school.png",
    });
    const instructor = entityPayload("instructor", {
      ...buildEntityForm(baseRow("instructor")),
      organization: "Salsa Lab",
      description: "Teaches salsa",
      image_url: "https://example.test/instructor.png",
    });
    expect(school).toMatchObject({
      address: "10 Main St",
      phone: "555-0100",
      description: "Weekly classes",
      image_url: "https://example.test/school.png",
      city: "Brooklyn",
      metro_slug: "new-york-city",
      borough: "brooklyn",
    });
    expect(instructor).toMatchObject({
      organization: "Salsa Lab",
      description: "Teaches salsa",
      image_url: "https://example.test/instructor.png",
    });
  });

  it("adds https:// to a schemeless website and image URL", () => {
    const payload = entityPayload("organizer", {
      ...buildEntityForm(baseRow("organizer")),
      website: "example.com/studio",
      image_url: "cdn.example.test/logo.png",
    });
    expect(payload).toMatchObject({
      website: "https://example.com/studio",
      image_url: "https://cdn.example.test/logo.png",
    });
  });

  it("keeps an explicit http:// scheme and completes a protocol-relative URL", () => {
    const payload = entityPayload("organizer", {
      ...buildEntityForm(baseRow("organizer")),
      website: "http://example.com",
      image_url: "//cdn.example.test/logo.png",
    });
    expect(payload).toMatchObject({ website: "http://example.com", image_url: "https://cdn.example.test/logo.png" });
  });
});

describe("slugPreview", () => {
  it("folds accents and punctuation into a URL slug", () => {
    expect(slugPreview("  Salsa Lab: NYC!  ")).toBe("salsa-lab-nyc");
    expect(slugPreview("Café Candela")).toBe("cafe-candela");
    expect(slugPreview("!!!")).toBe("");
  });
});

describe("findEntityDuplicates", () => {
  const row = (id: string, name: string, slug: string) => ({ ...baseRow("school"), id, name, slug });
  const rows = [row("a", "Salsa Lab", "salsa-lab"), row("b", "Candela", "candela"), row("c", "Salsa Lab", "salsa-lab-2")];

  it("matches the same name after case and spacing, or the same slug", () => {
    const byName = findEntityDuplicates(rows, { ...buildEntityForm(baseRow("school")), name: "  SALSA   lab " });
    expect(byName.map((match) => match.id)).toEqual(["a", "c"]);
    const bySlug = findEntityDuplicates(rows, { ...buildEntityForm(baseRow("school")), name: "Something else", slug: "candela" });
    expect(bySlug.map((match) => match.id)).toEqual(["b"]);
  });

  it("previews the generated slug when the field is blank, and skips the record being edited", () => {
    const matches = findEntityDuplicates(rows, { ...buildEntityForm(baseRow("school")), name: "Candela" }, "b");
    expect(matches).toEqual([]);
  });

  it("returns nothing for an empty name", () => {
    expect(findEntityDuplicates(rows, buildEntityForm(null))).toEqual([]);
  });
});

describe("validateEntityForm URLs", () => {
  const formWith = (website: string) => ({ ...buildEntityForm(baseRow("organizer")), website });

  it("accepts a bare domain", () => {
    expect(validateEntityForm(formWith("example.com"))).toBeNull();
  });

  it("rejects another scheme and whitespace", () => {
    expect(validateEntityForm(formWith("ftp://example.com"))?.field).toBe("website");
    expect(validateEntityForm(formWith("not a url"))?.field).toBe("website");
  });
});
