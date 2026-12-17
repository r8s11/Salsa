import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EntityWorkspaceProfilePage from "../pages/EntityWorkspaceProfilePage";
import { renderWorkspacePage, schoolWorkspace } from "../pages/workspaceTestKit";
import type { EntityWorkspace } from "../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "boston", name: "Boston" }], loading: false, error: null }),
}));
vi.mock("../hooks/useDanceStyleOptions", () => ({
  useDanceStyleOptions: () => ({ data: [], isError: false }),
}));

type RpcResult = { data: unknown; error: { message: string; code?: string } | null };

function serve(workspace: EntityWorkspace, overrides: Record<string, RpcResult> = {}) {
  rpc.mockImplementation((fn: string) =>
    Promise.resolve(
      overrides[fn] ??
        (fn === "entity_workspace" ? { data: workspace, error: null } : { data: null, error: null })
    )
  );
}

function renderProfile() {
  return renderWorkspacePage(
    <EntityWorkspaceProfilePage kind="school" />,
    "/host/schools/school-1/profile",
    "/host/schools/:id/profile"
  );
}

beforeEach(() => {
  rpc.mockReset();
});

describe("EntityWorkspaceProfilePage member connect prompt", () => {
  it("asks the managing member once whether to show the listing on their member page", async () => {
    serve(schoolWorkspace(), { my_member_connections: { data: [], error: null } });
    renderProfile();

    expect(
      await screen.findByText("Show Salsa Academy on your member page?")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByText("Show Salsa Academy on your member page?")).not.toBeInTheDocument();
    // Dismissing never connects: no write happened.
    expect(rpc).not.toHaveBeenCalledWith("member_connection_set", expect.anything());
  });

  it("connects on yes, writing only the connection", async () => {
    serve(schoolWorkspace(), { my_member_connections: { data: [], error: null }, member_connection_set: { data: true, error: null } });
    renderProfile();

    const yes = await screen.findByRole("button", { name: "Yes, show it" });
    // Enabled only once the member's connection list has loaded.
    await waitFor(() => expect(yes).toBeEnabled());
    fireEvent.click(yes);

    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("member_connection_set", {
        p_kind: "school",
        p_id: "school-1",
        p_connected: true,
      })
    );
    // Access is untouched: the connection write is the only write.
    const writes = rpc.mock.calls.filter(([fn]) => String(fn) === "member_connection_set");
    expect(writes).toEqual([["member_connection_set", { p_kind: "school", p_id: "school-1", p_connected: true }]]);
  });

  it("shows no prompt to an editor, who cannot change the connection", async () => {
    serve(schoolWorkspace({ role: "editor" }), { my_member_connections: { data: [], error: null } });
    renderProfile();

    await screen.findByText("Name");
    expect(screen.queryByText(/on your member page\?/)).not.toBeInTheDocument();
  });
});
