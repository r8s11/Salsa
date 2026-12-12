import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { DatabaseEvent } from "../model/types";
import { getEventProvenance } from "../model/eventProvenance";
import { EventProvenance } from "./EventProvenance";

const base = {
  source_type: "organizer",
  contact_website: null,
  public_entities: null,
} as unknown as Pick<DatabaseEvent, "source_type" | "contact_website" | "public_entities">;

describe("EventProvenance", () => {
  it("links a known public organizer source and never invents a verification date", () => {
    const event = {
      ...base,
      source_type: "organizer",
      contact_website: "javascript:alert(1)",
      public_entities: {
        organizer: {
          kind: "organizer",
          id: "org-1",
          name: "Boston Salsa Nights",
          slug: "boston-salsa-nights",
          description: null,
          image_url: null,
          city: "boston",
        },
      },
    } as unknown as Pick<DatabaseEvent, "source_type" | "contact_website" | "public_entities">;

    const provenance = getEventProvenance(event);
    expect(provenance.kind).toBe("known");
    expect(provenance.label).toBe("Organizer publication");
    expect(provenance.publicLinks).toEqual([
      { label: "Boston Salsa Nights", href: "/o/boston-salsa-nights", external: false },
    ]);

    render(
      <MemoryRouter>
        <EventProvenance event={{ ...event, updated_at: "2026-08-01T00:00:00Z" } as DatabaseEvent} />
      </MemoryRouter>
    );
    expect(screen.getByText("Record changed")).toBeInTheDocument();
    expect(screen.getByText("Aug 1, 2026")).toBeInTheDocument();
    expect(screen.getByText("Independent verification date")).toBeInTheDocument();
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
