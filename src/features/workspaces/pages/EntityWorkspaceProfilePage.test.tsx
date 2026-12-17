import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EntityWorkspaceProfilePage from "./EntityWorkspaceProfilePage";
import { renderWorkspacePage, schoolWorkspace, venueWorkspace } from "./workspaceTestKit";
import type { EntityWorkspace } from "../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "boston", name: "Boston" }], loading: false, error: null }),
}));
vi.mock("../hooks/useDanceStyleOptions", () => ({
  useDanceStyleOptions: () => ({ data: [{ id: "style-salsa", name: "Salsa", slug: "salsa" }], isError: false }),
}));

type RpcResult = { data: unknown; error: { message: string; code?: string } | null };

function serve(workspace: EntityWorkspace, overrides: Record<string, RpcResult> = {}) {
  rpc.mockImplementation((fn: string) =>
    Promise.resolve(overrides[fn] ?? (fn === "entity_workspace" ? { data: workspace, error: null } : { data: null, error: null }))
  );
}

function renderProfile(kind: "school" | "venue" | "instructor" = "school") {
  return renderWorkspacePage(
    <EntityWorkspaceProfilePage kind={kind} />,
    "/host/schools/school-1/profile",
    "/host/schools/:id/profile"
  );
}

beforeEach(() => {
  rpc.mockReset();
});

describe("EntityWorkspaceProfilePage", () => {
  it("shows the identity fields read-only with a note that Salsa Segura changes them", async () => {
    serve(schoolWorkspace());
    renderProfile();

    await screen.findByRole("form", { name: "Public profile" });
    expect(screen.getByText("Salsa Academy", { selector: "dd" })).toBeInTheDocument();
    expect(screen.getByText("boston", { selector: "dd" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "/s/salsa-academy" })).toBeInTheDocument();
    expect(screen.getByText(/set by Salsa Segura/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a change" })).toHaveAttribute("href", "/host/schools/school-1/requests");
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("City")).not.toBeInTheDocument();
  });

  it("offers exactly the school's editable fields", async () => {
    serve(schoolWorkspace());
    renderProfile();

    await screen.findByRole("form", { name: "Public profile" });
    for (const label of ["Description", "Profile photo", "Website", "Instagram", "Phone", "Street address", "Postal code"]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.queryByLabelText("Address line 2")).not.toBeInTheDocument();
  });

  it("saves the edit, disabling the button while pending and stating success inline", async () => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<RpcResult>();
    serve(schoolWorkspace());
    rpc.mockImplementation((fn: string) =>
      fn === "entity_profile_save"
        ? pending.promise
        : Promise.resolve({ data: fn === "my_member_connections" ? [] : schoolWorkspace(), error: null })
    );
    renderProfile();

    const save = await screen.findByRole("button", { name: "Save profile" });
    expect(save).toBeDisabled();
    await user.type(screen.getByLabelText("Website"), "https://academy.example");
    expect(save).toBeEnabled();
    await user.click(save);

    expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled();
    pending.resolve({ data: null, error: null });

    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    const call = rpc.mock.calls.find(([name]) => name === "entity_profile_save");
    expect(call?.[1]).toMatchObject({
      p_kind: "school",
      p_id: "school-1",
      p_payload: { website: "https://academy.example", description: "" },
    });
    // Identity fields never travel in the patch.
    expect(Object.keys(call?.[1].p_payload)).not.toEqual(expect.arrayContaining(["name"]));
  });

  it("states the server's refusal inline", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace(), {
      entity_profile_save: { data: null, error: { message: "Your role on this listing cannot make this change.", code: "42501" } },
    });
    renderProfile();

    await user.type(await screen.findByLabelText("Instagram"), "@salsaacademy");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your role on this listing cannot make this change.");
    expect(screen.getByRole("button", { name: "Save profile" })).toBeEnabled();
  });

  it("refuses a link that is not a web address before calling the database", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace());
    renderProfile();

    await user.type(await screen.findByLabelText("Website"), "academy.example");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByText(/Website must be a full link/)).toBeInTheDocument();
    expect(screen.getByLabelText("Website")).toHaveFocus();
    // The typed value survives the refusal, and nothing was saved.
    expect(screen.getByLabelText("Website")).toHaveValue("academy.example");
    expect(screen.getByText("Unsaved changes. Your public page still shows the last saved version.")).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalledWith("entity_profile_save", expect.anything());
  });

  it("points a saved published listing at its public page", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace());
    renderProfile();

    await user.type(await screen.findByLabelText("Website"), "https://academy.example");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("link", { name: "View your public page" })).toHaveAttribute("href", "/s/salsa-academy");
  });

  it("never links an unpublished listing to a public address", async () => {
    const user = userEvent.setup();
    const workspace = schoolWorkspace();
    serve({ ...workspace, entity: { ...workspace.entity, status: "needs_review" } } as EntityWorkspace);
    renderProfile();

    await screen.findByRole("form", { name: "Public profile" });
    expect(screen.queryByRole("link", { name: "/s/salsa-academy" })).not.toBeInTheDocument();
    expect(screen.getByText(/Not public until Salsa Segura approves it/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Website"), "https://academy.example");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved. The listing stays private until it is published.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /public page/ })).not.toBeInTheDocument();
  });

  it("tells a school manager which contact fields stay off the public page", async () => {
    serve(schoolWorkspace());
    renderProfile();

    await screen.findByRole("form", { name: "Public profile" });
    expect(screen.getByLabelText("Phone")).toHaveAccessibleDescription(/Not shown on your public page/);
    expect(screen.getByLabelText("Street address")).toHaveAccessibleDescription("Shown on your public page.");
  });

  it("keeps an editor out of the form", async () => {
    serve(schoolWorkspace({ role: "editor" }));
    renderProfile();

    expect(await screen.findByText(/only owners and managers change the public profile/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Public profile" })).not.toBeInTheDocument();
  });

  it("offers venue public and private fields with rights guidance", async () => {
    serve(venueWorkspace());
    renderProfile("venue");
    const description = await screen.findByLabelText("Description");
    expect(description).toHaveAttribute("maxlength", "1200");
    expect(description).toHaveAccessibleDescription(/Shown on your public page/);
    expect(screen.getByLabelText("Street address")).toHaveValue("5 Main St");
    const access = screen.getByLabelText("Visit and access note");
    expect(access).toHaveAttribute("maxlength", "600");
    expect(access).toHaveAccessibleDescription(/Public on a published listing/);
    expect(screen.getByLabelText("Street address")).toHaveAccessibleDescription(/Shown on your public page/);
    expect(screen.getByLabelText("Venue photo")).toHaveAccessibleDescription(/written permission to publish/);
    for (const label of ["Phone", "Address line 2", "Postal code"]) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/Not shown on your public page/);
    }
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
  });

  it("saves the boundary description and the kept venue photo in a patch", async () => {
    const workspace = venueWorkspace();
    workspace.entity.image_url = "https://img.example/club.webp";
    serve(workspace);
    renderProfile("venue");
    fireEvent.change(await screen.findByLabelText("Description"), { target: { value: "x".repeat(1200) } });
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("entity_profile_save", { p_kind: "venue", p_id: "venue-1", p_payload: expect.objectContaining({ description: "x".repeat(1200), image_url: "https://img.example/club.webp" }) });
  });

  it("refuses a file that is not a supported image before anything is saved", async () => {
    serve(venueWorkspace());
    renderProfile("venue");
    const input = await screen.findByLabelText("Venue photo");
    // A PDF is neither a JPEG, PNG nor WebP: the picker rejects it by type.
    fireEvent.change(input, { target: { files: [new File(["%PDF"], "flyer.pdf", { type: "application/pdf" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPEG, PNG, or WebP image.");
    expect(rpc.mock.calls.some(([name]) => name === "entity_profile_save")).toBe(false);
  });

  it("clears an existing venue image", async () => {
    const workspace = venueWorkspace();
    workspace.entity.image_url = "https://img.example/old.jpg";
    serve(workspace);
    renderProfile("venue");
    await userEvent.click(await screen.findByRole("button", { name: "Remove" }));
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("entity_profile_save", expect.objectContaining({ p_payload: expect.objectContaining({ image_url: "" }) }));
  });

  it("shows server refusals for venue edits", async () => {
    serve(venueWorkspace(), { entity_profile_save: { data: null, error: { message: "Image link must be a full https:// link.", code: "22023" } } });
    renderProfile("venue");
    fireEvent.change(await screen.findByLabelText("Description"), { target: { value: "Friday nights" } });
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Image link must be a full https:// link.");
  });

  function serveDj(entity: Record<string, unknown>, overrides: Record<string, RpcResult> = {}) {
    const workspace = schoolWorkspace();
    serve({ ...workspace, kind: "dj", offerings: null, entity: { ...workspace.entity, music_url: null, ...entity } } as EntityWorkspace, overrides);
    renderWorkspacePage(<EntityWorkspaceProfilePage kind="dj" />, "/host/djs/dj-1/profile", "/host/djs/:id/profile");
  }

  it("saves the DJ's music details and explicitly enables the visit counter", async () => {
    serveDj({});
    fireEvent.change(await screen.findByLabelText("Currently listening"), { target: { value: "Siembra" } });
    fireEvent.change(screen.getByLabelText("Musical mood"), { target: { value: "Salsa dura" } });
    const counter = screen.getByRole("checkbox", { name: "Show visit counter" });
    expect(counter).not.toBeChecked();
    await userEvent.click(counter);
    await userEvent.click(screen.getByRole("button", { name: "Add record" }));
    fireEvent.change(screen.getByLabelText("Record 1 title"), { target: { value: "Siembra" } });
    fireEvent.change(screen.getByLabelText("Record 1 artist"), { target: { value: "Willie Colón and Rubén Blades" } });
    const recordLink = screen.getByLabelText("Record 1 link");
    fireEvent.change(recordLink, { target: { value: "http://example.com/siembra" } });
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(recordLink).toHaveFocus();
    expect(recordLink).toHaveAccessibleDescription("Enter a full HTTPS link, or leave it blank.");
    fireEvent.change(recordLink, { target: { value: "https://example.com/siembra" } });
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved.")).toBeVisible();
    expect(rpc).toHaveBeenCalledWith("entity_profile_save", expect.objectContaining({
      p_payload: expect.objectContaining({
        currently_listening: "Siembra",
        musical_mood: "Salsa dura",
        show_visit_counter: true,
        favorite_records: [{ title: "Siembra", artist: "Willie Colón and Rubén Blades", url: "https://example.com/siembra" }],
      }),
    }));
  });

  it("frames the cover with the arrow keys and saves the position with the profile", async () => {
    serveDj({ cover_image_url: "https://img.example/cover.jpg", cover_position: "50% 30%" });
    const frame = await screen.findByLabelText(/Cover photograph framing/);
    expect(frame.querySelector("img")).toHaveStyle({ objectPosition: "50% 30%" });
    fireEvent.keyDown(frame, { key: "ArrowUp" });
    expect(screen.getByText("Showing 50% across, 35% down")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved.")).toBeVisible();
    const payload = rpc.mock.calls.find(([fn]) => fn === "entity_profile_save")?.[1].p_payload;
    expect(payload).toMatchObject({ cover_position: "50% 35%", image_position: "" });
    fireEvent.click(screen.getByRole("button", { name: "Centre" }));
    expect(screen.getByText("Centred")).toBeInTheDocument();
  });

  it("groups DJ fields and moves focus from jump links to each section", async () => {
    serveDj({});
    await screen.findByRole("textbox", { name: "Stage display name" });
    for (const name of ["Identity", "Photos", "Music", "Links", "Appearance"]) {
      const section = screen.getByRole("group", { name });
      fireEvent.click(screen.getByRole("link", { name }));
      expect(section).toHaveFocus();
    }
  });

  it("starts the turntable from the old featured link and saves canonical lists, never embed code", async () => {
    serveDj({ music_url: "https://soundcloud.com/dj-luna/friday" });
    const music = await screen.findByRole("textbox", { name: "On My Turntable" });
    expect(music).toHaveValue("https://soundcloud.com/dj-luna/friday");
    const save = screen.getByRole("button", { name: "Save profile" });

    fireEvent.change(music, { target: { value: 'https://soundcloud.com/dj-luna/friday\n<iframe src="https://open.spotify.com/embed/track/x"></iframe>' } });
    await userEvent.click(save);
    expect(music).toHaveFocus();
    expect(screen.getByText(/Line 2 is not a public Spotify/)).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalledWith("entity_profile_save", expect.anything());

    fireEvent.change(music, { target: { value: "https://youtu.be/abcdefghijk?si=tracking\n\nhttps://mixcloud.com/dj-luna/friday-social\nhttps://dj-luna.bandcamp.com/album/dura" } });
    const specialties = screen.getByRole("textbox", { name: "Specialties" });
    await userEvent.type(specialties, " Salsa dura{Enter}");
    await userEvent.type(specialties, " Bachata{Enter}");
    fireEvent.change(screen.getByLabelText("TikTok"), { target: { value: "https://tiktok.com/@djluna?lang=en" } });
    await userEvent.click(save);
    expect(await screen.findByText("Saved.")).toBeVisible();
    const payload = rpc.mock.calls.find(([fn]) => fn === "entity_profile_save")?.[1].p_payload;
    expect(payload).toMatchObject({
      music_links: ["https://www.youtube.com/watch?v=abcdefghijk", "https://www.mixcloud.com/dj-luna/friday-social/", "https://dj-luna.bandcamp.com/album/dura"],
      specialties: ["Salsa dura", "Bachata"],
      social_links: { tiktok: "https://www.tiktok.com/@djluna" },
    });
    expect(payload).not.toHaveProperty("music_url");
    expect(music).toHaveValue("https://www.youtube.com/watch?v=abcdefghijk\nhttps://www.mixcloud.com/dj-luna/friday-social/\nhttps://dj-luna.bandcamp.com/album/dura");
  });

  it("refuses a social link from the wrong site and clears the turntable with an empty list", async () => {
    serveDj({ music_links: ["https://soundcloud.com/dj-luna/friday"], social_links: {} });
    fireEvent.change(await screen.findByLabelText("Facebook"), { target: { value: "https://facebook.com.evil.example/djluna" } });
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByLabelText("Facebook")).toHaveFocus();
    expect(screen.getByText(/Use your Facebook profile link/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Facebook"), { target: { value: "" } });
    fireEvent.change(screen.getByRole("textbox", { name: "On My Turntable" }), { target: { value: "" } });
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved.")).toBeVisible();
    expect(rpc).toHaveBeenCalledWith("entity_profile_save", expect.objectContaining({ p_payload: expect.objectContaining({ music_links: [], social_links: {} }) }));
  });

  it("edits the Top 7 by explicit position, lists followers to pick, and drops picks that are no longer public", async () => {
    const kiko = { kind: "dj", id: "dj-2", name: "Kiko Mambo", slug: "kiko", image_url: null };
    const fan = { kind: "member", name: "Marisol P", slug: "marisol", image_url: null };
    serveDj(
      { top_friends: [{ position: 3, available: true, ...kiko }, { position: 5, kind: "venue", available: false }] },
      { dj_top_friend_search: { data: [fan, kiko], error: null } },
    );
    expect(await screen.findByText(/no longer public \(#5\)/)).toBeInTheDocument();

    // Followers are listed before any search: no exact username needed.
    expect(await screen.findByText("Follower · @marisol")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("dj_top_friend_search", expect.objectContaining({ p_query: "" }));
    await userEvent.type(screen.getByLabelText("Find a profile"), "mari");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(rpc).toHaveBeenCalledWith("dj_top_friend_search", expect.objectContaining({ p_query: "mari" }));
    expect(await screen.findByRole("button", { name: "In your Top 7" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Add at #1" }));
    await userEvent.click(screen.getByRole("button", { name: "Move Kiko Mambo up" }));
    expect(screen.getByText("Kiko Mambo moved to #2.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Stage display name"), {target:{value:"DJ Sol"}});
    expect(screen.getByRole("heading",{name:"DJ Sol",level:2})).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("entity_profile_save", expect.objectContaining({
      p_payload: expect.objectContaining({ display_name:"DJ Sol", top_friends: [{ position: 1, kind: "member", username: "marisol" }, { position: 2, kind: "dj", id: "dj-2" }] }),
    }));
  });

  it("previews and cancels personalization without publishing it", async () => {
    serveDj({display_name:"DJ Luna",theme:"original"});
    fireEvent.change(await screen.findByLabelText("Stage display name"), {target:{value:"New name"}});
    await userEvent.selectOptions(screen.getByLabelText("Profile theme"),"underground");
    const title = screen.getByRole("heading",{name:"New name",level:2});
    expect(title.closest("article")).toHaveAttribute("data-theme","underground");
    await userEvent.click(screen.getByRole("button",{name:"Cancel changes"}));
    expect(screen.getByRole("heading",{name:"DJ Luna",level:2}).closest("article")).toHaveAttribute("data-theme","original");
    expect(rpc).not.toHaveBeenCalledWith("entity_profile_save",expect.anything());
  });

  it("keeps venue editors out of the profile form", async () => {
    serve(venueWorkspace({ role: "editor" }));
    renderProfile("venue");
    expect(await screen.findByText(/only owners and managers change the public profile/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Public profile" })).not.toBeInTheDocument();
  });
});

describe("instructor lessons editor", () => {
  const instructor: Extract<EntityWorkspace, { kind: "instructor" }> = {
    kind: "instructor", role: "owner", members: [], upcoming: [], offerings: null,
    entity: {
      id: "instructor-1", name: "Ana Rivera", slug: "ana-rivera", status: "active", city: "boston", state_region: "MA",
      country: "US", organization: null, website: null, instagram: null, description: null, image_url: null,
      specialties: ["instructor"],
    },
  };
  const teaching = (extra: Record<string, unknown> = {}) => ({
    data: { offers: [], hours: [], time_zone: null, intake: "off", intake_effective: "off", has_controller: false, is_controller: false, ...extra },
    error: null,
  });

  it("saves multiple artist specialties and keeps Instructor in the canonical list", async () => {
    const user = userEvent.setup();
    serve(instructor, { instructor_teaching_manage: teaching() });
    renderProfile("instructor");

    const specialties = await screen.findByLabelText("Artist specialties");
    await user.clear(specialties);
    await user.type(specialties, "Musician, Dance performer");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(rpc).toHaveBeenCalledWith("entity_profile_save", {
      p_kind: "instructor",
      p_id: "instructor-1",
      p_payload: expect.objectContaining({
        specialties: ["musician", "dance_performer", "instructor"],
      }),
    });
  });

  it("keeps intake closed on an unverified listing and saves an unpriced offer as unpriced", async () => {
    const user = userEvent.setup();
    serve(instructor, { instructor_teaching_manage: teaching(), instructor_offer_save: { data: "offer-1", error: null } });
    renderProfile("instructor");

    expect(await screen.findByText(/stay off until Salsa Segura verifies/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept new inquiries" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add offer" }));
    await user.click(screen.getByRole("checkbox", { name: "Beginner" }));
    await user.click(screen.getByRole("checkbox", { name: "Salsa" }));
    await user.click(screen.getByRole("button", { name: "Add offer" }));

    expect(rpc).toHaveBeenCalledWith("instructor_offer_save", {
      p_instructor_id: "instructor-1",
      p_offer_id: null,
      p_payload: expect.objectContaining({ service: "private_lesson", levels: ["beginner"], style_ids: ["style-salsa"], price_cents: null, price_currency: null, price_unit: null }),
    });
  });

  it("refuses a price without what it covers before calling the database", async () => {
    const user = userEvent.setup();
    serve(instructor, { instructor_teaching_manage: teaching() });
    renderProfile("instructor");

    await user.click(await screen.findByRole("button", { name: "Add offer" }));
    await user.type(screen.getByLabelText("Public price"), "40");
    await user.click(screen.getByRole("button", { name: "Add offer" }));

    expect(screen.getByText("Choose what the price covers.")).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalledWith("instructor_offer_save", expect.anything());
  });

  it("saves two Monday windows in one call with the zone", async () => {
    const user = userEvent.setup();
    serve(instructor, {
      instructor_teaching_manage: teaching({ hours: [{ weekday: 1, start: "10:00", end: "12:00" }], time_zone: "America/New_York" }),
      instructor_hours_save: { data: [], error: null },
    });
    renderProfile("instructor");

    await user.click(await screen.findByRole("button", { name: "Add window" }));
    await user.click(screen.getByRole("button", { name: "Save hours" }));

    expect(rpc).toHaveBeenCalledWith("instructor_hours_save", {
      p_instructor_id: "instructor-1",
      p_time_zone: "America/New_York",
      p_windows: [{ weekday: 1, start: "10:00", end: "12:00" }, { weekday: 1, start: "18:00", end: "20:00" }],
    });
  });

  it("lets only the verified instructor accept inquiries", async () => {
    const user = userEvent.setup();
    serve(instructor, { instructor_teaching_manage: teaching({ has_controller: true, is_controller: true }), instructor_intake_set: { data: "open", error: null } });
    renderProfile("instructor");

    await user.click(await screen.findByRole("button", { name: "Accept new inquiries" }));
    expect(rpc).toHaveBeenCalledWith("instructor_intake_set", { p_instructor_id: "instructor-1", p_intake: "open" });
  });
});
