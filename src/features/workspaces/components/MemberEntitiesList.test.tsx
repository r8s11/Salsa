import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MemberEntitiesList from "./MemberEntitiesList";
import { renderWorkspacePage } from "../pages/workspaceTestKit";

const rpc = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc, from } }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));

type Row = { kind: string; id: string; name: string; member_role: string; status?: string; city?: null; slug?: string; image_url?: null };

// Shaped like organizer_members with its joined organizers row.
const ORGANIZER_ROW = {
  member_role: "manager",
  status: "active",
  organizers: {
    id: "org-1",
    name: "Havana Nights",
    slug: "havana-nights",
    status: "active",
    description: null,
    logo_url: null,
    website: null,
    instagram: null,
    organizer_type: null,
    primary_city: null,
  },
};

const membership = (overrides: Partial<Row> = {}): Row => ({
  kind: "school",
  id: "school-1",
  name: "Salsa Academy",
  member_role: "owner",
  status: "active",
  city: null,
  slug: "salsa-academy",
  image_url: null,
  ...overrides,
});

function serve({ memberships = [], connections = [] }: { memberships?: Row[]; connections?: { kind: string; id: string }[] }) {
  rpc.mockImplementation((fn: string) =>
    Promise.resolve(
      fn === "my_entity_memberships"
        ? { data: memberships, error: null }
        : fn === "my_member_connections"
          ? { data: connections, error: null }
          : { data: null, error: null }
    )
  );
  // organizer_members read: one active organizer membership.
  from.mockReturnValue({
    select: () => ({
      eq: () => ({
        order: () =>
          Promise.resolve({
            data: [ORGANIZER_ROW],
            error: null,
          }),
      }),
    }),
  });
}

const renderList = () =>
  renderWorkspacePage(<MemberEntitiesList />, "/host", "/host");

beforeEach(() => {
  rpc.mockReset();
  from.mockReset();
});

describe("MemberEntitiesList", () => {
  it("lists entity and organizer memberships together with manage and show kept apart", async () => {
    serve({ memberships: [membership()], connections: [{ kind: "school", id: "school-1" }] });
    renderList();

    expect(await screen.findByText("Salsa Academy")).toBeInTheDocument();
    expect(screen.getByText("Havana Nights")).toBeInTheDocument();
    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(screen.getByText("Manager")).toBeInTheDocument();
    // Two controls per manageable row, each naming its own job.
    expect(screen.getAllByRole("link", { name: "Open workspace" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Remove from my member page" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Show on my member page" })).toHaveAttribute("aria-pressed", "false");
  });

  it("gives an editor no connection toggle, since only managers may connect", async () => {
    serve({ memberships: [membership({ member_role: "editor" })] });
    renderList();

    const school = (await screen.findByText("Salsa Academy")).closest("li");
    expect(school).not.toBeNull();
    expect(within(school!).getByText("Editor")).toBeInTheDocument();
    // The organizer row (manager) still carries one; the editor's school row does not.
    expect(within(school!).queryByRole("button", { name: /member page/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show on my member page" })).toBeInTheDocument();
  });

  it("offers the request page when the member manages nothing", async () => {
    serve({});
    from.mockReturnValue({
      select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }) }),
    });
    renderList();

    expect(await screen.findByText(/No listings yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a listing" })).toHaveAttribute("href", "/request-listing");
  });
});
