import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import AdminGeographyPage from "./AdminGeographyPage";
import { useGeographicCorrection, useGeographicOverview } from "../hooks/useGeographicOverview";
import type { AdminGeographicOverview } from "../api/geographyRepo";

vi.mock("../hooks/useGeographicOverview");

const overview: AdminGeographicOverview = {
  metros: [
    {
      slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US", status: "active",
      latitude: 42.36, longitude: -71.06, createdAt: "2026-01-01T00:00:00Z",
      counts: { events: 12, profiles: 3, schools: 2, venues: 5, organizers: 1, instructors: 4, artists: 0 },
    },
    {
      slug: "salem-nh", name: "Salem", stateRegion: "NH", countryCode: "US", status: "active",
      latitude: null, longitude: null, createdAt: "2026-02-01T00:00:00Z",
      counts: { events: 0, profiles: 0, schools: 0, venues: 0, organizers: 0, instructors: 0, artists: 0 },
    },
  ],
  unresolved: [
    { kind: "school", id: "s1", name: "Foo Hall", city: "Nowhere", stateRegion: null, country: null, createdAt: "2026-03-01T00:00:00Z" },
  ],
  recent: [{ slug: "salem-nh", name: "Salem", stateRegion: "NH", createdAt: "2026-02-01T00:00:00Z" }],
  issues: [{ kind: "venue", id: "v1", name: "Odd Place", stateRegion: "Massachusetts", country: "US" }],
  generatedAt: "2026-12-15T00:00:00Z",
};

const mutateAsync = vi.fn();

describe("AdminGeographyPage", () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    (useGeographicOverview as Mock).mockReturnValue({ overview, loading: false, error: null, refetch: vi.fn() });
    (useGeographicCorrection as Mock).mockReturnValue({ mutateAsync, isPending: false });
  });

  it("lists cities with real reference counts and no-coordinate state", () => {
    render(<AdminGeographyPage />);
    expect(screen.getByRole("heading", { name: "Geography" })).toBeInTheDocument();
    const boston = screen.getByRole("heading", { name: "Boston, MA" }).closest("li") as HTMLElement;
    expect(within(boston).getByText(/12 events/)).toBeInTheDocument();
    expect(within(boston).getByText(/5 venues/)).toBeInTheDocument();
    const salem = screen.getByRole("heading", { name: "Salem, NH" }).closest("li") as HTMLElement;
    expect(within(salem).getByText(/no coordinates/)).toBeInTheDocument();
    expect(within(salem).getByText("No linked records")).toBeInTheDocument();
  });

  it("filters the city list", async () => {
    render(<AdminGeographyPage />);
    await userEvent.type(screen.getByRole("searchbox", { name: "Filter cities" }), "bost");
    expect(screen.getByRole("heading", { name: "Boston, MA" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Salem, NH" })).not.toBeInTheDocument();
  });

  it("shows unresolved locations, recent cities and issues on their tabs", async () => {
    render(<AdminGeographyPage />);
    const tabs = screen.getByRole("tablist", { name: "Geography views" });
    await userEvent.click(within(tabs).getByRole("tab", { name: /Unresolved/ }));
    expect(screen.getByRole("heading", { name: "Foo Hall" })).toBeInTheDocument();
    await userEvent.click(within(tabs).getByRole("tab", { name: /Recently created/ }));
    expect(screen.getByText(/salem-nh · created/)).toBeInTheDocument();
    await userEvent.click(within(tabs).getByRole("tab", { name: /Integrity issues/ }));
    expect(screen.getByText(/expected a two-letter state code/)).toBeInTheDocument();
  });

  it("previews a merge before applying it", async () => {
    mutateAsync.mockResolvedValueOnce({ dry_run: true, from: "salem-nh", to: "boston", references: { "schools.metro_slug": 1 } });
    render(<AdminGeographyPage />);
    const salem = screen.getByRole("heading", { name: "Salem, NH" }).closest("li") as HTMLElement;
    await userEvent.click(within(salem).getByText("Correct this city"));
    await userEvent.selectOptions(within(salem).getByLabelText("Target city"), "boston");
    await userEvent.type(within(salem).getByLabelText("Reason"), "Duplicate of Boston");
    await userEvent.click(within(salem).getByRole("button", { name: "Preview merge" }));
    expect(mutateAsync).toHaveBeenCalledWith({ operation: "merge", from: "salem-nh", to: "boston", reason: "Duplicate of Boston", dryRun: true });
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/1 in schools.metro_slug/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Nothing is deleted/)).toBeInTheDocument();
  });

  it("requires a reason before previewing", async () => {
    render(<AdminGeographyPage />);
    const salem = screen.getByRole("heading", { name: "Salem, NH" }).closest("li") as HTMLElement;
    await userEvent.click(within(salem).getByText("Correct this city"));
    await userEvent.click(within(salem).getByRole("button", { name: "Preview merge" }));
    expect(within(salem).getByRole("alert")).toHaveTextContent("Choose the target city first.");
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("renders the error with a retry", () => {
    const refetch = vi.fn();
    (useGeographicOverview as Mock).mockReturnValue({ overview: null, loading: false, error: "offline", refetch });
    render(<AdminGeographyPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("offline");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
