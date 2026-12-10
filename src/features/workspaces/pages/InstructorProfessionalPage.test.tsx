import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InstructorProfessionalPage from "./InstructorProfessionalPage";
import { member, renderWorkspacePage } from "./workspaceTestKit";
import type { EntityWorkspace, ManagedInstructorProfile, WorkspaceRole } from "../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "boston", name: "Boston" }, { slug: "new-york-city", name: "New York City" }], loading: false, error: null }),
}));
vi.mock("../hooks/useDanceStyleOptions", () => ({
  useDanceStyleOptions: () => ({
    data: [
      { id: "salsa", name: "Salsa", slug: "salsa", parent_id: null },
      { id: "on2", name: "On2", slug: "on2", parent_id: "salsa" },
      { id: "bachata", name: "Bachata", slug: "bachata", parent_id: null },
    ],
    isPending: false,
    isError: false,
  }),
}));

const workspace = (role: WorkspaceRole) =>
  ({
    kind: "instructor",
    role,
    members: [member("owner")],
    upcoming: [],
    offerings: null,
    entity: { id: "inst-1", name: "Nia Cruz", slug: "nia-cruz", status: "active", city: "boston", state_region: null, country: null, organization: null, website: null, instagram: null, description: null, image_url: null },
  }) as unknown as EntityWorkspace;

const emptyProfile: ManagedInstructorProfile = {
  introduction: null, biography: null, philosophy: null, years_dancing: null, years_teaching: null,
  levels: [], primary_metro_slug: null, style_ids: [], language_codes: [], service_areas: [], entries: [],
};

type RpcResult = { data: unknown; error: { message: string; code?: string } | null };

function serve(role: WorkspaceRole, profile: ManagedInstructorProfile = emptyProfile, overrides: Record<string, (args: Record<string, unknown>) => RpcResult> = {}) {
  rpc.mockImplementation((fn: string, args: Record<string, unknown>) => {
    if (overrides[fn]) return Promise.resolve(overrides[fn](args));
    if (fn === "entity_workspace") return Promise.resolve({ data: workspace(role), error: null });
    if (fn === "instructor_media_manage")
      return Promise.resolve({ data: { photo_url: null, cover_url: null, gallery: [], videos: [], links: {} }, error: null });
    if (fn === "instructor_profile_manage")
      return Promise.resolve({
        data: { profile, options: { languages: [{ code: "en", name: "English" }, { code: "es", name: "Spanish" }], neighborhoods: [{ metro_slug: "boston", borough: null, slug: "back-bay" }] } },
        error: null,
      });
    return Promise.resolve({ data: profile, error: null });
  });
}

const renderPage = () => renderWorkspacePage(<InstructorProfessionalPage />, "/host/instructors/inst-1/professional", "/host/instructors/:id/professional");
const calls = (fn: string) => rpc.mock.calls.filter(([name]) => name === fn).map(([, args]) => args);

beforeEach(() => rpc.mockReset());

describe("InstructorProfessionalPage", () => {
  it("saves years independently and empty text as absent", async () => {
    serve("manager", { ...emptyProfile, biography: "Old bio" });
    renderPage();
    const basics = within(await screen.findByRole("form", { name: "Basics" }));
    await userEvent.clear(basics.getByLabelText("Biography"));
    await userEvent.type(basics.getByLabelText("Years teaching"), "6");
    await userEvent.click(basics.getByRole("button", { name: "Save basics" }));
    await waitFor(() => expect(calls("instructor_profile_basics_save")).toHaveLength(1));
    expect(calls("instructor_profile_basics_save")[0]).toEqual({
      p_instructor_id: "inst-1",
      p_payload: { introduction: null, biography: null, philosophy: null, years_dancing: null, years_teaching: 6 },
    });
  });

  it("refuses a bad year in the field and sends nothing", async () => {
    serve("owner");
    renderPage();
    const basics = within(await screen.findByRole("form", { name: "Basics" }));
    await userEvent.type(basics.getByLabelText("Years dancing"), "2.5");
    await userEvent.click(basics.getByRole("button", { name: "Save basics" }));
    expect(basics.getByLabelText("Years dancing")).toHaveAccessibleDescription("Enter a whole number from 0 to 80, or leave it empty.");
    expect(calls("instructor_profile_basics_save")).toHaveLength(0);
  });

  it("keeps the draft and says why when the server refuses a group", async () => {
    serve("owner", emptyProfile, {
      instructor_profile_selections_save: () => ({ data: null, error: { message: "Choose styles from the list.", code: "22023" } }),
    });
    renderPage();
    const styles = within(await screen.findByRole("form", { name: "Styles and levels" }));
    expect(styles.getByRole("group", { name: "Salsa" })).toBeInTheDocument();
    await userEvent.click(styles.getByRole("checkbox", { name: "On2" }));
    await userEvent.click(styles.getByRole("checkbox", { name: "Advanced" }));
    await userEvent.click(styles.getByRole("button", { name: "Save styles and levels" }));
    expect(await styles.findByRole("alert")).toHaveTextContent("Choose styles from the list.");
    expect(styles.getByRole("checkbox", { name: "On2" })).toBeChecked();
    expect(calls("instructor_profile_selections_save")[0]).toEqual({ p_instructor_id: "inst-1", p_payload: { style_ids: ["on2"], levels: ["advanced"] } });
    expect(styles.getByRole("status")).toHaveTextContent("Unsaved changes.");
  });

  it("sends training in the order shown after moving an entry", async () => {
    const entries = [
      { kind: "training" as const, title: "Mambo intensive", source: null, year_from: 2015, year_to: 2017 },
      { kind: "certification" as const, title: "Teacher course", source: "Academy", year_from: null, year_to: 2019 },
    ];
    serve("owner", { ...emptyProfile, entries }, {
      instructor_profile_training_save: (args) => ({ data: { ...emptyProfile, entries: args.p_entries }, error: null }),
    });
    renderPage();
    const training = within(await screen.findByRole("form", { name: "Training" }));
    await userEvent.click(training.getByRole("button", { name: /Move up\s*Teacher course/ }));
    await userEvent.click(training.getByRole("button", { name: "Save training" }));
    await waitFor(() => expect(training.getByRole("status")).toHaveTextContent("Saved."));
    expect(calls("instructor_profile_training_save")[0]).toEqual({ p_instructor_id: "inst-1", p_entries: [entries[1], entries[0]] });
    expect(training.getByRole("group", { name: "Certification 1" })).toBeInTheDocument();
    expect(training.getByRole("group", { name: "Training 2" })).toBeInTheDocument();
  });

  it("saves languages and places without touching styles", async () => {
    serve("owner", emptyProfile);
    renderPage();
    const places = within(await screen.findByRole("form", { name: "Languages and places" }));
    await userEvent.click(places.getByRole("checkbox", { name: "Spanish" }));
    await userEvent.selectOptions(places.getByLabelText("Home city"), "boston");
    await userEvent.click(places.getByRole("button", { name: "Add a place" }));
    await userEvent.selectOptions(places.getByLabelText("Neighborhood"), "back-bay");
    await userEvent.click(places.getByRole("button", { name: "Save languages and places" }));
    await waitFor(() => expect(calls("instructor_profile_selections_save")).toHaveLength(1));
    expect(calls("instructor_profile_selections_save")[0]).toEqual({
      p_instructor_id: "inst-1",
      p_payload: { language_codes: ["es"], primary_metro_slug: "boston", service_areas: [{ metro_slug: "boston", neighborhood: "back-bay" }] },
    });
  });

  it("shows unsaved edits without opening inquiry, claim or share controls or making RPCs", async () => {
    serve("owner", emptyProfile, {
      public_instructor_teaching: () => ({ data: { offers: [], hours: [], time_zone: null, intake: "open" }, error: null }),
    });
    renderPage();
    await userEvent.type(await screen.findByLabelText("Introduction"), "Draft introduction");
    const count = rpc.mock.calls.length;
    await userEvent.click(screen.getByRole("button", { name: "Preview profile" }));
    const preview = within(screen.getByRole("region", { name: "Preview" }));
    expect(preview.getByText(/Preview, not published/)).toBeInTheDocument();
    expect(preview.getByText("Draft introduction")).toBeInTheDocument();
    expect(preview.getByText("Book Instructor").closest("button")).toBeDisabled();
    expect(preview.queryByRole("form")).not.toBeInTheDocument();
    expect(rpc).toHaveBeenCalledTimes(count);
  });

  it("shows editors the access message, not the editors", async () => {
    serve("editor");
    renderPage();
    expect(await screen.findByText(/only owners and managers change the public profile/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Basics" })).not.toBeInTheDocument();
    expect(calls("instructor_profile_manage")).toHaveLength(0);
  });
});
