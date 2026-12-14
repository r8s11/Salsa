import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { DatabaseEvent } from "../model/types";
import { getEventProvenance } from "../model/eventProvenance";
import { eventAuthor } from "../model/eventAuthor";
import { EventProvenance } from "./EventProvenance";

const base = {
  source_type: "organizer",
  contact_website: null,
  public_entities: null,
} as unknown as Pick<DatabaseEvent, "source_type" | "contact_website" | "public_entities">;

const organizer = {
  kind: "organizer",
  id: "org-1",
  name: "Boston Salsa Nights",
  slug: "boston-salsa-nights",
  description: null,
  image_url: null,
  city: "boston",
};

function renderProvenance(event: Partial<DatabaseEvent> & Pick<DatabaseEvent, "source_type">) {
  return render(
    <MemoryRouter>
      <EventProvenance
        event={{ ...base, updated_at: "2026-08-01T00:00:00Z", ...event } as DatabaseEvent}
      />
    </MemoryRouter>
  );
}

describe("EventProvenance", () => {
  it("links a known public organizer source and never invents a verification date", () => {
    const event = {
      ...base,
      source_type: "organizer",
      contact_website: "javascript:alert(1)",
      public_entities: { organizer },
    } as unknown as Pick<DatabaseEvent, "source_type" | "contact_website" | "public_entities">;

    const provenance = getEventProvenance(event);
    expect(provenance.kind).toBe("known");
    expect(provenance.label).toBe("Organizer publication");
    expect(provenance.publicLinks).toEqual([
      { label: "Boston Salsa Nights", href: "/o/boston-salsa-nights", external: false },
    ]);

    renderProvenance({ source_type: "organizer", public_entities: { organizer } as never });
    expect(screen.getByText("Record changed")).toBeInTheDocument();
    expect(screen.getByText("Aug 1, 2026")).toBeInTheDocument();
    expect(screen.getByText("Independent verification date")).toBeInTheDocument();
    expect(screen.getByText("Not recorded")).toBeInTheDocument();
  });

  it("shows the real public organizer as the author, not the private submitter", () => {
    renderProvenance({ source_type: "organizer", public_entities: { organizer } as never });
    const author = screen.getByText(/Published by/).closest("p")!;
    expect(within(author).getByRole("link", { name: "Boston Salsa Nights" })).toHaveAttribute(
      "href",
      "/o/boston-salsa-nights"
    );
  });

  it("shows no author byline when the source is absent", () => {
    expect(eventAuthor({ source_type: "admin", public_entities: null })).toBeNull();
    renderProvenance({ source_type: "admin" });
    expect(screen.getByText("Salsa Segura publication")).toBeInTheDocument();
    expect(screen.queryByText(/Published by/)).not.toBeInTheDocument();
  });

  it("attributes a community submission to nobody by name", () => {
    renderProvenance({ source_type: "user_submission" });
    expect(screen.getByText("Community submission")).toBeInTheDocument();
    expect(screen.getByText(/submitter identity is private/i)).toBeInTheDocument();
    expect(screen.queryByText(/Published by/)).not.toBeInTheDocument();
  });

  it("keeps the correction path reachable from the revision note", () => {
    renderProvenance({ source_type: "organizer", public_entities: { organizer } as never });
    expect(screen.getByRole("link", { name: "How corrections work" })).toHaveAttribute(
      "href",
      "/help/listing-methodology#corrections-and-updates"
    );
    expect(screen.getByRole("link", { name: "Report a correction" })).toHaveAttribute("href", "/contact");
    expect(screen.getByText(/not a fresh check of every detail/)).toBeInTheDocument();
  });

  it("keeps a record date for a corrected article instead of resetting it", () => {
    renderProvenance({ source_type: "admin", updated_at: "2026-09-14T00:00:00Z" });
    expect(screen.getByText("Sep 14, 2026")).toBeInTheDocument();
  });

  it("labels an old record date as possibly out of date without claiming a fresh check", () => {
    renderProvenance({ source_type: "admin", updated_at: "2024-01-02T00:00:00Z" });
    expect(screen.getByText("Jan 2, 2024")).toBeInTheDocument();
    expect(screen.getByText(/not a fresh check of every detail/i)).toBeInTheDocument();
    // It never invents a verification date it has no record of.
    expect(screen.getByText("Not recorded")).toBeInTheDocument();
  });

  it("uses an unknown case when source provenance is absent", () => {
    const provenance = getEventProvenance({
      ...base,
      source_type: "unknown",
    } as unknown as Pick<DatabaseEvent, "source_type" | "contact_website" | "public_entities">);
    expect(provenance.kind).toBe("unknown");
    expect(provenance.label).toBe("Publication source unknown");
  });

  it("keeps community submitter identity private", () => {
    const provenance = getEventProvenance({
      ...base,
      source_type: "user_submission",
    });
    expect(provenance.kind).toBe("private");
    expect(provenance.label).toBe("Community submission");
    expect(provenance.description).toMatch(/submitter identity is private/i);
  });
});
