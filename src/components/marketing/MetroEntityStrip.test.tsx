import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MetroEntityStrip from "./MetroEntityStrip";
import { useLandingEntities } from "../../features/metros/hooks/useLandingEntities";
import type { LandingEntities, LandingEntitiesResult } from "../../features/metros/hooks/useLandingEntities";
import type { PublicEntityRef } from "../../features/entities/model";

vi.mock("../../features/metros/hooks/useLandingEntities", () => ({ useLandingEntities: vi.fn(), LANDING_ENTITY_KINDS: ["school", "instructor", "dj", "venue", "organizer", "artist"] }));
vi.mock("../../features/metros/hooks/useMetros", () => ({ useMetroName: () => (slug: string) => (slug === "boston" ? "Boston" : null) }));

const ref = (kind: PublicEntityRef["kind"], id: string, name: string): PublicEntityRef => ({
  kind, id, name, slug: `${name.toLowerCase().replaceAll(" ", "-")}`, description: null, image_url: null, city: "boston",
});

function show() {
  return render(<MemoryRouter><MetroEntityStrip city="boston" /></MemoryRouter>);
}

function mock(data: LandingEntities | undefined, extra: { isLoading?: boolean; error?: Error | null } = {}) {
  const result: LandingEntitiesResult = {
    data, isLoading: extra.isLoading ?? false, error: extra.error ?? null,
  };
  vi.mocked(useLandingEntities).mockReturnValue(result);
}

describe("MetroEntityStrip", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists only the kinds this city actually has, with links into each directory", () => {
    mock({ school: [ref("school", "s1", "Ritmo School")], dj: [ref("dj", "d1", "DJ Sol")] });
    show();
    expect(screen.getByRole("heading", { name: /Salsa in Boston/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Schools/ })).toHaveAttribute("href", "/schools?city=boston");
    expect(screen.getByRole("link", { name: "Ritmo School" })).toHaveAttribute("href", "/s/ritmo-school");
    expect(screen.getByRole("link", { name: /DJs/ })).toBeInTheDocument();
    // No instructor or venue heading when the city has none.
    expect(screen.queryByRole("link", { name: /Instructors/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Venues/ })).not.toBeInTheDocument();
  });

  it("renders nothing for a city with no approved entity, so no empty page section", () => {
    mock({});
    const { container } = show();
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing while loading or after a read problem", () => {
    mock(undefined, { isLoading: true });
    expect(show().container).toBeEmptyDOMElement();
    mock(undefined, { error: new Error("offline") });
    expect(show().container).toBeEmptyDOMElement();
  });
});
