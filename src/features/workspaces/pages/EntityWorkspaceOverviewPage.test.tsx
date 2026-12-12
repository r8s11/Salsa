import { fireEvent, screen, within } from "@testing-library/react";
import { Link } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EntityWorkspaceOverviewPage from "./EntityWorkspaceOverviewPage";
import { member, pricePlan, privateOffer, renderWorkspacePage, schoolClass, schoolWorkspace } from "./workspaceTestKit";
import type { EntityWorkspace } from "../model";
import WorkspaceFrame from "../components/WorkspaceFrame";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));

function serve(workspace: EntityWorkspace) {
  rpc.mockResolvedValue({ data: workspace, error: null });
}

const upcoming = [
  {
    id: "event-1",
    slug: "salsa-social",
    title: "Salsa Social",
    event_date: "2026-10-20T00:00:00Z",
    city: "boston",
    location: "Havana Club",
    image_url: null,
  },
];

beforeEach(() => {
  rpc.mockReset();
});

describe("EntityWorkspaceOverviewPage", () => {
  it("never displays the previous school's data while a different direct link is checked", async () => {
    const denial = { data: null, error: { code: "42501", message: "You do not manage this listing." } };
    const { promise, resolve } = Promise.withResolvers<typeof denial>();
    rpc.mockResolvedValueOnce({ data: schoolWorkspace(), error: null });
    rpc.mockReturnValueOnce(promise);
    renderWorkspacePage(
      <>
        <Link to="/host/schools/other-school">Open another school</Link>
        <EntityWorkspaceOverviewPage kind="school" />
      </>,
      "/host/schools/school-1",
      "/host/schools/:id",
    );
    await screen.findByRole("heading", { name: "Salsa Academy" });
    fireEvent.click(screen.getByRole("link", { name: "Open another school" }));
    expect(screen.queryByRole("heading", { name: "Salsa Academy" })).not.toBeInTheDocument();
    await screen.findByRole("status", { name: "Loading listing" });

    resolve(denial);
    expect(await screen.findByRole("heading", { name: /can’t open this listing/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Salsa Academy" })).not.toBeInTheDocument();
  });
 
  it("rechecks a previously opened workspace before rendering it after a revisit", async () => {
    const denial = { data: null, error: { code: "42501", message: "You do not manage this listing." } };
    const { promise, resolve } = Promise.withResolvers<typeof denial>();
    rpc.mockResolvedValueOnce({ data: schoolWorkspace(), error: null });
    rpc.mockResolvedValueOnce(denial);
    rpc.mockReturnValueOnce(promise);
    renderWorkspacePage(
      <>
        <Link to="/host/schools/other-school">Go to another school</Link>
        <Link to="/host/schools/school-1">Return to first school</Link>
        <EntityWorkspaceOverviewPage kind="school" />
      </>,
      "/host/schools/school-1",
      "/host/schools/:id",
    );
    await screen.findByRole("heading", { name: "Salsa Academy" });
    fireEvent.click(screen.getByRole("link", { name: "Go to another school" }));
    await screen.findByRole("heading", { name: /can’t open this listing/ });
    fireEvent.click(screen.getByRole("link", { name: "Return to first school" }));
    expect(screen.queryByRole("heading", { name: "Salsa Academy" })).not.toBeInTheDocument();
    await screen.findByRole("status", { name: "Loading listing" });

    resolve(denial);
    expect(await screen.findByRole("heading", { name: /can’t open this listing/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Salsa Academy" })).not.toBeInTheDocument();
  });

  it("names the listing, its status, the caller's role and the public page", async () => {
    serve(schoolWorkspace({ role: "manager" }));
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    expect(await screen.findByRole("heading", { level: 1, name: "Salsa Academy" })).toBeInTheDocument();
    expect(screen.getByText("School · Overview")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.getByText("Your role: Manager")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View public page/ })).toHaveAttribute("href", "/s/salsa-academy");
    expect(screen.getByRole("link", { name: "School workspace guide" })).toHaveAttribute("href", "/help/schools");
    expect(screen.getByText(/Your role is Manager, so Team is not shown/)).toBeInTheDocument();
  });

  it("links a venue to its public page and profile settings", async () => {
    const venue: EntityWorkspace = {
      kind: "venue",
      role: "owner",
      members: [member("owner")],
      upcoming: [],
      offerings: null,
      entity: {
        id: "venue-1",
        name: "Havana Club",
        slug: "havana-club",
        status: "active",
        city: "boston",
        state_region: null,
        country: null,
        address_line1: null,
        address_line2: null,
        postal_code: null,
        website: null,
        instagram: null,
        phone: null,
        description: null,
        visit_access_note: null,
        image_url: null,
      },
    };
    serve(venue);
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="venue" />, "/host/venues/venue-1", "/host/venues/:id");

    expect(await screen.findByRole("link", { name: /View public page/ })).toHaveAttribute("href", "/v/havana-club");
    expect(screen.getByRole("link", { name: "Venue workspace guide" })).toHaveAttribute("href", "/help/venues");
    expect(screen.getByRole("link", { name: "Open profile settings" })).toHaveAttribute("href", "/host/venues/venue-1/profile");
    // Venues carry no timetable.
    expect(screen.queryByText("The week's timetable")).not.toBeInTheDocument();
  });

  it("offers shared posting from managed venue, school and artist workspaces", async () => {
    serve(schoolWorkspace());
    const school = renderWorkspacePage(
      <WorkspaceFrame kind="school" id="school-1" section="Overview">{() => null}</WorkspaceFrame>,
      "/host/schools/school-1",
      "/host/schools/:id"
    );
    expect(await screen.findByRole("link", { name: "Post a one-off event" })).toHaveAttribute(
      "href",
      "/submit?school=salsa-academy"
    );
    school.unmount();

    const venue: EntityWorkspace = {
      kind: "venue",
      role: "owner",
      members: [member("owner")],
      upcoming: [],
      offerings: null,
      entity: {
        id: "venue-1", name: "Havana Club", slug: "havana-club", status: "active",
        city: "boston", state_region: null, country: null, address_line1: "5 Main St",
        address_line2: null, postal_code: null, website: null, instagram: null,
        phone: null, description: null, visit_access_note: null, image_url: null,
      },
    };
    serve(venue);
    const venueRender = renderWorkspacePage(
      <WorkspaceFrame kind="venue" id="venue-1" section="Overview">{() => null}</WorkspaceFrame>,
      "/host/venues/venue-1",
      "/host/venues/:id"
    );
    expect(await screen.findByRole("link", { name: "Post an event" })).toHaveAttribute(
      "href",
      "/submit?venue=havana-club"
    );
    venueRender.unmount();

    const artist: EntityWorkspace = {
      kind: "instructor",
      role: "owner",
      members: [member("owner")],
      upcoming: [],
      offerings: null,
      entity: {
        id: "instructor-1", name: "Carla Reyes", slug: "carla-reyes", status: "active",
        city: "boston", state_region: null, country: null, organization: null,
        website: null, instagram: null, description: null, image_url: null,
      },
    };
    serve(artist);
    const artistRender = renderWorkspacePage(
      <WorkspaceFrame kind="instructor" id="instructor-1" section="Overview">{() => null}</WorkspaceFrame>,
      "/host/instructors/instructor-1",
      "/host/instructors/:id"
    );
    // An artist owner posts through their own composer, not a public suggestion.
    expect(await screen.findByRole("link", { name: "Post an event" })).toHaveAttribute(
      "href",
      "/host/instructors/instructor-1/events/new"
    );
    artistRender.unmount();

    serve({ ...artist, role: "editor" });
    renderWorkspacePage(
      <WorkspaceFrame kind="instructor" id="instructor-1" section="Overview">{() => null}</WorkspaceFrame>,
      "/host/instructors/instructor-1",
      "/host/instructors/:id"
    );
    // An editor has no composer, so the flyer-first page files it for review.
    expect(await screen.findByRole("link", { name: "Post an event" })).toHaveAttribute(
      "href",
      "/submit?instructor=carla-reyes"
    );
  });

  it("withholds the public link while the listing awaits review", async () => {
    const workspace = schoolWorkspace();
    serve({ ...workspace, entity: { ...workspace.entity, status: "needs_review" } });
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    expect(await screen.findByText("Awaiting review")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /View public page/ })).not.toBeInTheDocument();
  });

  it("does not offer a public page or lead action for an archived listing", async () => {
    const workspace = schoolWorkspace({ role: "admin" });
    serve({ ...workspace, entity: { ...workspace.entity, status: "archived" } });
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    expect(await screen.findByText("Archived")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /View public page|Open timetable/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/awaiting review/i)).not.toBeInTheDocument();
  });

  it.each(["owner", "manager", "editor"] as const)("keeps the %s oriented on a listing subpage", async (role) => {
    serve(schoolWorkspace({ role }));
    renderWorkspacePage(
      <WorkspaceFrame kind="school" id="school-1" section="Timetable">{() => null}</WorkspaceFrame>,
      "/host/schools/school-1/timetable",
      "/host/schools/:id/timetable"
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Salsa Academy" })).toBeInTheDocument();
    expect(screen.getByText("School · Timetable")).toBeInTheDocument();
    expect(screen.getByText(`Your role: ${role[0].toUpperCase()}${role.slice(1)}`)).toBeInTheDocument();
    const nav = within(screen.getByRole("navigation", { name: "Listing pages" }));
    expect(nav.getByRole("link", { name: "Timetable" })).toHaveAttribute("aria-current", "page");
    const overview = nav.getByRole("link", { name: "Overview" });
    expect(overview).toHaveAttribute("href", "/host/schools/school-1");
    expect(overview).not.toHaveAttribute("aria-current");
  });

  it("sets a school's standing figures and a seven-division week", async () => {
    serve(
      schoolWorkspace({
        members: [member("owner"), member("editor")],
        offerings: {
          classes: [schoolClass(), schoolClass({ id: "class-2", title: "Paused class", status: "paused" })],
          privates: [privateOffer()],
          plans: [pricePlan(), pricePlan({ id: "plan-2", name: "Membership", plan_type: "membership" })],
        },
        upcoming,
      })
    );
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    await screen.findByRole("heading", { level: 1, name: "Salsa Academy" });
    const figures = document.querySelector(".ws-figures") as HTMLElement;
    const figure = (label: RegExp) => within(screen.getByText(label).closest(".desk__count") as HTMLElement).getByText(/^\d+$/).textContent;
    expect(figures).not.toBeNull();
    expect(figure(/active class/)).toBe("1");
    expect(figure(/private lesson/)).toBe("1");
    expect(figure(/price plans/)).toBe("2");
    expect(figure(/team members/)).toBe("2");

    const week = screen.getByRole("region", { name: "The week's timetable" });
    expect(within(week).getByText("Tuesday")).toBeInTheDocument();
    expect(within(week).getAllByText("No classes.")).toHaveLength(6);
    expect(within(week).getByText("Salsa On2 Fundamentals")).toBeInTheDocument();
    // A paused class is not on the public week.
    expect(within(week).queryByText("Paused class")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit timetable" })).toHaveAttribute(
      "href",
      "/host/schools/school-1/timetable"
    );
  });

  it("lists upcoming linked nights as links to their event pages", async () => {
    serve(schoolWorkspace({ upcoming }));
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    const nights = await screen.findByRole("region", { name: "Upcoming nights" });
    expect(within(nights).getByRole("link", { name: "Salsa Social" })).toHaveAttribute("href", "/events/salsa-social");
  });

  it("says plainly when no night is linked yet", async () => {
    serve(schoolWorkspace());
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    expect(await screen.findByText(/No upcoming nights are linked/)).toBeInTheDocument();
  });

  it("explains a refused listing and links back to Host", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "You do not manage this listing.", code: "42501" } });
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    expect(await screen.findByRole("heading", { name: "You can’t open this listing" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Host" })).toHaveAttribute("href", "/host");
    expect(screen.getByRole("link", { name: "How to claim a listing" })).toHaveAttribute("href", "/help/listing-access#submit-a-claim");
  });

  it("offers a retry when the read fails for another reason", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "network down", code: "500" } });
    serve(schoolWorkspace());
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("network down");
    alert.querySelector("button")?.click();
    expect(await screen.findByRole("heading", { level: 1, name: "Salsa Academy" })).toBeInTheDocument();
  });

  it.each(["editor", "owner", "admin"] as const)("selects help for a school %s", async (role) => {
    serve(schoolWorkspace({ role }));
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="school" />, "/host/schools/school-1", "/host/schools/:id");
    expect(await screen.findByRole("link", { name: "School workspace guide" })).toHaveAttribute("href", "/help/schools");
    const help = screen.getByRole("complementary", { name: "Help for this page" });
    expect(screen.getByRole("link", { name: "Open timetable" })).toHaveAttribute("href", "/host/schools/school-1/timetable");
    expect(within(help).queryByText(/Profile, Requests and Team are not shown/)!==null).toBe(role==="editor");
    expect(within(help).queryByText(/Only an Owner/)).not.toBeInTheDocument();
  });

  it.each([
    ["owner", "active", "Manage artist events", "/host/instructors/instructor-1/events"],
    ["manager", "active", "Manage artist events", "/host/instructors/instructor-1/events"],
    ["manager", "needs_review", "Open profile settings", "/host/instructors/instructor-1/profile"],
    ["editor", "needs_review", "View linked nights", "#workspace-upcoming"],
  ] as const)("gives the artist %s the right action when %s", async (role, status, label, href) => {
    const instructor: EntityWorkspace = {
      kind: "instructor",
      role,
      members: [member(role)],
      upcoming: [],
      offerings: null,
      entity: {
        id: "instructor-1",
        name: "Carla Reyes",
        slug: "carla-reyes",
        status,
        city: "boston",
        state_region: null,
        country: null,
        organization: null,
        website: null,
        instagram: null,
        description: null,
        image_url: null,
      },
    };
    serve(instructor);
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="instructor" />, "/host/instructors/instructor-1", "/host/instructors/:id");

    expect(await screen.findByRole("link", { name: label })).toHaveAttribute("href", href);
    if (status !== "active") {
      expect(screen.queryByRole("link", { name: /View public page|Manage artist events/ })).not.toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Artist workspace guide" })).toHaveAttribute("href", "/help/artists");
  });

  it.each([
    ["owner", "Manage residencies", "/host/djs/dj-1/residencies"],
    ["manager", "View linked nights", "#workspace-upcoming"],
    ["editor", "View linked nights", "#workspace-upcoming"],
  ] as const)("gives the DJ %s an available action and a guide", async (role, label, href) => {
    const dj: EntityWorkspace = {
      kind: "dj",
      role,
      members: [member(role)],
      upcoming: [],
      offerings: null,
      entity: {
        id: "dj-1",
        name: "DJ Ray",
        slug: "dj-ray",
        status: "active",
        city: "boston",
        state_region: null,
        country: null,
        website: null,
        instagram: null,
        description: null,
        image_url: null,
        music_url: null,
      },
    };
    serve(dj);
    renderWorkspacePage(<EntityWorkspaceOverviewPage kind="dj" />, "/host/djs/dj-1", "/host/djs/:id");

    expect(await screen.findByRole("link", { name: /View public page/ })).toHaveAttribute("href", "/dj/dj-ray");
    expect(screen.getByRole("link", { name: "DJ workspace guide" })).toHaveAttribute("href", "/help/djs");
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    if (role !== "owner") {
      expect(screen.queryByRole("link", { name: /Manage residencies|Open profile settings/ })).not.toBeInTheDocument();
    }
  });
});
