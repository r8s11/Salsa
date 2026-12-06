import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SchoolRosterPage from "./SchoolRosterPage";
import { renderWorkspacePage, schoolWorkspace } from "./workspaceTestKit";
import type { EntityWorkspace, SchoolRelationship } from "../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));

const pending: SchoolRelationship = {
  school_id: "school-1",
  instructor_id: "artist-9",
  status: "requested_by_instructor",
  roles: ["instructor"],
  proposed_roles: ["instructor"],
  proposed_by_side: "instructor",
  proposed_by_user_id: "user-instructor",
  revision: 1,
  updated_at: "2026-12-05T10:00:00Z",
  school_name: "Salsa Academy",
  school_slug: "salsa-academy",
  instructor_name: "Ana Rivera",
  instructor_slug: "ana-rivera",
  current_teaching_appointment: false,
  history: [],
};

function serve(
  workspace: EntityWorkspace,
  relationships: SchoolRelationship[],
  overrides: Record<string, { data: unknown; error: unknown }> = {},
) {
  rpc.mockImplementation((fn: string) => {
    if (fn === "entity_workspace") return Promise.resolve({ data: workspace, error: null });
    if (fn === "school_instructor_relationship_list_for_school")
      return Promise.resolve({ data: relationships, error: null });
    if (fn === "public_entity_directory") {
      return Promise.resolve({
        data: [
          { kind: "instructor", id: "artist-8", name: "Ana Ríos", slug: "ana-rios", city: "Miami", state_region: "FL", description: null },
        ],
        error: null,
      });
    }
    return Promise.resolve(overrides[fn] ?? { data: null, error: null });
  });
}

function renderSchool() {
  return renderWorkspacePage(<SchoolRosterPage kind="school" />, "/host/schools/school-1/roster", "/host/schools/:id/roster");
}

function calls(fn: string) {
  return rpc.mock.calls.filter(([name]) => name === fn);
}

beforeEach(() => {
  rpc.mockReset();
});

describe("SchoolRosterPage", () => {
  it("shows who asked for a pending relationship", async () => {
    serve(schoolWorkspace(), [pending]);

    renderSchool();

    expect(await screen.findByRole("heading", { name: "Ana Rivera" })).toBeTruthy();
    expect(screen.getByText("Waiting for the school")).toBeTruthy();
    expect(screen.getByText(/They asked/)).toBeTruthy();
  });

  it("approves a pending request and shows Confirmed", async () => {
    serve(schoolWorkspace(), [pending]);
    const user = userEvent.setup();
    renderSchool();

    await user.click(await screen.findByRole("button", { name: "Approve" }));

    await waitFor(() =>
      expect(calls("school_instructor_relationship_approve")[0][1]).toMatchObject({
        p_school_id: "school-1",
        p_instructor_id: "artist-9",
        p_side: "school",
        p_revision: 1,
      })
    );
    expect(await screen.findByText("Confirmed.")).toBeTruthy();
  });

  it("shows the access message to a caller who does not hold this listing", async () => {
    rpc.mockImplementation((fn: string) => {
      if (fn === "entity_workspace") {
        return Promise.resolve({ data: null, error: { message: "Only a listing owner or manager can read it.", code: "42501" } });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderSchool();

    expect(await screen.findByText("You can’t open this listing")).toBeTruthy();
  });

  it("asks for confirmation before ending, then shows Ended", async () => {
    serve(schoolWorkspace(), [{ ...pending, status: "confirmed", current_teaching_appointment: true, revision: 2 }]);
    const user = userEvent.setup();
    renderSchool();

    await user.click(await screen.findByRole("button", { name: "End" }));
    expect(screen.getByRole("button", { name: "Confirm end" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Confirm end" }));

    await waitFor(() =>
      expect(calls("school_instructor_relationship_end")[0][1]).toMatchObject({ p_side: "school", p_revision: 2 })
    );
    expect(await screen.findByText("Ended.")).toBeTruthy();
  });

  it("keeps the row and shows an error when the call fails", async () => {
    serve(schoolWorkspace(), [pending], {
      school_instructor_relationship_approve: { data: null, error: { message: "Stale revision", code: "40001" } },
    });
    const user = userEvent.setup();
    renderSchool();

    await user.click(await screen.findByRole("button", { name: "Approve" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Stale revision");
    expect(screen.getByRole("heading", { name: "Ana Rivera" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
  });
});