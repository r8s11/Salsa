import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SchoolTimetablePage from "./SchoolTimetablePage";
import { renderWorkspacePage, schoolClass, schoolWorkspace } from "./workspaceTestKit";
import type { EntityWorkspace } from "../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("../api/danceStylesRepo", () => ({
  fetchActiveDanceStyles: vi.fn(() =>
    Promise.resolve([
      { id: "style-salsa", name: "Salsa" },
      { id: "style-bachata", name: "Bachata" },
    ])
  ),
}));

const ARTISTS = [
  { kind: "instructor", id: "artist-9", name: "Ana Rivera", slug: "ana-rivera", city: "Boston", state_region: "MA", description: null },
  { kind: "instructor", id: "artist-8", name: "Ana Ríos", slug: "ana-rios", city: "Miami", state_region: "FL", description: null },
];

function serve(workspace: EntityWorkspace) {
  rpc.mockImplementation((fn: string) => {
    if (fn === "entity_workspace") return Promise.resolve({ data: workspace, error: null });
    if (fn === "school_offering_save") return Promise.resolve({ data: "new-class", error: null });
    if (fn === "school_class_change_save") return Promise.resolve({ data: null, error: null });
    if (fn === "school_class_change_clear") return Promise.resolve({ data: null, error: null });
    if (fn === "school_offering_delete") return Promise.resolve({ data: null, error: null });
    if (fn === "public_entity_directory") return Promise.resolve({ data: ARTISTS, error: null });
    return Promise.resolve({ data: null, error: null });
  });
}

function renderTimetable() {
  return renderWorkspacePage(<SchoolTimetablePage />, "/host/schools/school-1/timetable", "/host/schools/:id/timetable");
}

function calls(fn: string) {
  return rpc.mock.calls.filter(([name]) => name === fn);
}

beforeEach(() => {
  rpc.mockReset();
});

describe("SchoolTimetablePage", () => {
  it("sets the week as seven divisions Monday to Sunday, keeping a day with nothing in it", async () => {
    serve(schoolWorkspace({ offerings: { classes: [schoolClass({ weekday: 2 })] } }));
    renderTimetable();

    await screen.findByText("Salsa On2 Fundamentals");
    const days = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    // The two starts sit above the week; the week follows as seven days.
    expect(days).toEqual(["What are you adding?", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    const monday = screen.getByRole("region", { name: "Monday" });
    expect(within(monday).getByText("No classes.")).toBeInTheDocument();
  });

  it("states each class as time range, title, style, level, instructor, room and drop-in price", async () => {
    serve(schoolWorkspace({ offerings: { classes: [schoolClass()] } }));
    renderTimetable();

    const tuesday = await screen.findByRole("region", { name: "Tuesday" });
    expect(within(tuesday).getByText("7:00 PM – 8:00 PM")).toBeInTheDocument();
    expect(within(tuesday).getByText("Salsa On2 Fundamentals")).toBeInTheDocument();
    for (const detail of ["Salsa", "Beginner", "Ana Rivera", "Studio B", "Drop-in $20"]) {
      expect(within(tuesday).getByText(detail)).toBeInTheDocument();
    }
  });

  it("marks a paused class", async () => {
    serve(schoolWorkspace({ offerings: { classes: [schoolClass({ status: "paused" })] } }));
    renderTimetable();

    expect(await screen.findByText(/Paused — hidden from the public page/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resume Salsa On2 Fundamentals" })).toBeInTheDocument();
  });

  it("offers a weekly class and a one-off event as separate, named starts", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace());
    renderTimetable();

    const starts = await screen.findByRole("region", { name: "What are you adding?" });
    // A one-off workshop goes to the dated event form, scoped to this school.
    const oneOff = within(starts).getByRole("link", { name: "Post a one-off event" });
    expect(oneOff).toHaveAttribute("href", "/submit?school=salsa-academy");
    expect(oneOff).toHaveAccessibleDescription(/calendar on that date only, never in the weekly timetable/);

    // A weekly class opens the timetable's own class editor, ready to type.
    await user.click(within(starts).getByRole("button", { name: "Add a weekly class" }));
    const form = screen.getByRole("form", { name: "New class on Monday" });
    expect(within(form).getByLabelText("Title")).toHaveFocus();
    await user.type(within(form).getByLabelText("Title"), "Salsa Basics");
    await user.selectOptions(within(form).getByLabelText("Day"), "5");
    await user.click(within(form).getByRole("button", { name: "Add class" }));
    await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
    expect(calls("school_offering_save")[0][1]).toMatchObject({ p_type: "class", p_payload: { weekday: 5 } });

    // Private lessons and price plans keep their own pages.
    const nav = screen.getByRole("navigation", { name: "Listing pages" });
    expect(within(nav).getByRole("link", { name: "Privates" })).toHaveAttribute("href", "/host/schools/school-1/privates");
    expect(within(nav).getByRole("link", { name: "Prices" })).toHaveAttribute("href", "/host/schools/school-1/prices");
  });

  it("holds the one-off start until the listing is published", async () => {
    serve(schoolWorkspace({ entity: { ...schoolWorkspace().entity, status: "needs_review" } }));
    renderTimetable();

    const starts = await screen.findByRole("region", { name: "What are you adding?" });
    expect(within(starts).queryByRole("link", { name: "Post a one-off event" })).not.toBeInTheDocument();
    expect(within(starts).getByText("You can post one once this listing is published.")).toBeInTheDocument();
  });

  it("saves a new class in place, converting the drop-in price to cents", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace());
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: "Add a class on Monday" }));
    const form = screen.getByRole("form", { name: "New class on Monday" });
    await user.type(within(form).getByLabelText("Title"), "Bachata Sensual");
    fireEvent.change(within(form).getByLabelText("Start time"), { target: { value: "20:15" } });
    await user.selectOptions(within(form).getByLabelText("Dance style"), "Bachata");
    await user.type(within(form).getByLabelText("Drop-in price (USD)"), "12.50");
    await user.click(within(form).getByRole("button", { name: "Add class" }));

    await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
    expect(calls("school_offering_save")[0][1]).toEqual({
      p_school_id: "school-1",
      p_type: "class",
      p_id: null,
      p_payload: {
        title: "Bachata Sensual",
        style_term_id: "style-bachata",
        level: "all",
        weekday: 1,
        start_time: "20:15",
        duration_minutes: 60,
        instructor_id: null,
        instructor_name: null,
        room: null,
        drop_in_cents: 1250,
        notes: null,
        status: "active",
      },
    });
    await waitFor(() => expect(screen.queryByRole("form")).not.toBeInTheDocument());
  });

  it("validates before calling the database", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace());
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: "Add a class on Friday" }));
    const form = screen.getByRole("form", { name: "New class on Friday" });
    await user.type(within(form).getByLabelText("Drop-in price (USD)"), "twenty");
    await user.click(within(form).getByRole("button", { name: "Add class" }));

    expect(await within(form).findByText("Title must be 2–120 characters.")).toBeInTheDocument();
    expect(within(form).getByText("Enter a price like 20 or 12.50.")).toBeInTheDocument();
    expect(within(form).getByLabelText("Title")).toHaveFocus();
    expect(calls("school_offering_save")).toHaveLength(0);
  });

  it("surfaces the database's refusal verbatim and keeps the form open", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace());
    rpc.mockImplementation((fn: string) =>
      fn === "school_offering_save"
        ? Promise.resolve({ data: null, error: { message: "Unknown dance style", code: "22023" } })
        : Promise.resolve({ data: schoolWorkspace(), error: null })
    );
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: "Add a class on Monday" }));
    const form = screen.getByRole("form", { name: "New class on Monday" });
    await user.type(within(form).getByLabelText("Title"), "Bachata Sensual");
    await user.click(within(form).getByRole("button", { name: "Add class" }));

    expect(await within(form).findByRole("alert")).toHaveTextContent("Unknown dance style");
    expect(screen.getByRole("form", { name: "New class on Monday" })).toBeInTheDocument();
  });

  it("edits a class in its own row", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace({ offerings: { classes: [schoolClass({ instructor_id: "artist-1" })] } }));
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: "Edit Salsa On2 Fundamentals" }));
    const form = screen.getByRole("form", { name: "Edit Salsa On2 Fundamentals" });
    // The whole-class editor says it changes every week and where one date is changed instead.
    expect(form).toHaveAccessibleDescription(/Saving changes every week of this class.*use Dates under the class/);
    const room = within(form).getByLabelText("Room");
    await user.clear(room);
    await user.type(room, "Studio C");
    await user.click(within(form).getByRole("button", { name: "Save class" }));

    await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
    const args = calls("school_offering_save")[0][1];
    expect(args.p_id).toBe("class-1");
    // The artist link survives an unrelated edit.
    expect(args.p_payload).toMatchObject({ room: "Studio C", instructor_id: "artist-1", drop_in_cents: 2000 });
  });

  describe("instructor", () => {
    async function openEdit(user: UserEvent, entry = schoolClass({ instructor_id: "artist-1" })) {
      serve(schoolWorkspace({ offerings: { classes: [entry] } }));
      renderTimetable();
      await user.click(await screen.findByRole("button", { name: "Edit Salsa On2 Fundamentals" }));
      return screen.getByRole("form", { name: "Edit Salsa On2 Fundamentals" });
    }

    it("links the artist picked from the results", async () => {
      const user = userEvent.setup();
      serve(schoolWorkspace());
      renderTimetable();

      await user.click(await screen.findByRole("button", { name: "Add a class on Monday" }));
      const form = screen.getByRole("form", { name: "New class on Monday" });
      await user.type(within(form).getByLabelText("Title"), "Bachata Sensual");
      await user.type(within(form).getByLabelText("Instructor"), "Ana");
      await user.click(await within(form).findByRole("option", { name: /Ana Ríos.*Miami, FL/ }));
      await user.click(within(form).getByRole("button", { name: "Add class" }));

      await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
      expect(calls("school_offering_save")[0][1].p_payload).toMatchObject({
        instructor_id: "artist-8",
        instructor_name: "Ana Ríos",
      });
    });

    it("saves a typed name as plain text without a link", async () => {
      const user = userEvent.setup();
      serve(schoolWorkspace());
      renderTimetable();

      await user.click(await screen.findByRole("button", { name: "Add a class on Monday" }));
      const form = screen.getByRole("form", { name: "New class on Monday" });
      await user.type(within(form).getByLabelText("Title"), "Bachata Sensual");
      // Exactly the name of a listed artist, but never picked.
      await user.type(within(form).getByLabelText("Instructor"), "Ana Rivera");
      await within(form).findByRole("option", { name: /Ana Rivera/ });
      await user.click(within(form).getByRole("button", { name: "Add class" }));

      await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
      expect(calls("school_offering_save")[0][1].p_payload).toMatchObject({
        instructor_id: null,
        instructor_name: "Ana Rivera",
      });
    });

    it("shows the existing link and unlinks it only on request", async () => {
      const user = userEvent.setup();
      const form = await openEdit(user);

      expect(within(form).getByLabelText("Instructor")).toHaveValue("Ana Rivera");
      await user.click(within(form).getByRole("button", { name: "Unlink Ana Rivera" }));
      await user.click(within(form).getByRole("button", { name: "Save class" }));

      await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
      expect(calls("school_offering_save")[0][1].p_payload).toMatchObject({
        instructor_id: null,
        instructor_name: "Ana Rivera",
      });
    });

    it("surfaces a rejected instructor and keeps the form open", async () => {
      const user = userEvent.setup();
      const form = await openEdit(user);
      rpc.mockImplementation((fn: string) =>
        fn === "school_offering_save"
          ? Promise.resolve({ data: null, error: { message: "Unknown instructor", code: "22023" } })
          : Promise.resolve({ data: null, error: null })
      );

      await user.click(within(form).getByRole("button", { name: "Save class" }));

      expect(await within(form).findByRole("alert")).toHaveTextContent("This linked artist is no longer active. Unlink them, then save again.");
      expect(screen.getByRole("form", { name: "Edit Salsa On2 Fundamentals" })).toBeInTheDocument();
    });
  });

  it("pauses a class with one press", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace({ offerings: { classes: [schoolClass()] } }));
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: "Pause Salsa On2 Fundamentals" }));

    await waitFor(() => expect(calls("school_offering_save")).toHaveLength(1));
    expect(calls("school_offering_save")[0][1].p_payload).toMatchObject({ status: "paused" });
  });

  it("deletes only after confirmation", async () => {
    const user = userEvent.setup();
    serve(schoolWorkspace({ offerings: { classes: [schoolClass()] } }));
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: "Delete Salsa On2 Fundamentals" }));
    expect(calls("school_offering_delete")).toHaveLength(0);
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete class" }));

    await waitFor(() => expect(calls("school_offering_delete")).toHaveLength(1));
    expect(calls("school_offering_delete")[0][1]).toEqual({
      p_school_id: "school-1",
      p_type: "class",
      p_id: "class-1",
    });
  });

  it("explains a refusal with a way back to Host", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: "You do not manage this listing.", code: "42501" },
    });
    renderTimetable();

    expect(await screen.findByRole("heading", { name: "You can’t open this listing" })).toBeInTheDocument();
    expect(screen.getByText(/You do not manage this listing\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Host" })).toHaveAttribute("href", "/host");
  });
});


describe("SchoolTimetablePage dates", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-03T17:00:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks whether a time change is for one date or for it and every later date", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serve(schoolWorkspace({ offerings: { classes: [schoolClass()] } }));
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: /^Dates/ }));
    await user.click(screen.getByRole("button", { name: "Change Tue, Dec 15" }));
    const form = screen.getByRole("form", { name: "Change Tue, Dec 15" });
    expect(within(form).getByRole("radio", { name: "Only Tue, Dec 15" })).toBeChecked();
    await user.click(within(form).getByRole("radio", { name: "Tue, Dec 15 and all later dates" }));
    fireEvent.change(within(form).getByLabelText("Start time"), { target: { value: "20:00" } });
    await user.click(within(form).getByRole("button", { name: "Save change" }));

    await waitFor(() => expect(calls("school_class_change_save")).toHaveLength(1));
    expect(calls("school_class_change_save")[0][1]).toEqual({
      p_school_id: "school-1",
      p_series_id: "class-1",
      p_local_date: "2026-12-15",
      p_scope: "future",
      p_changes: { start_time: "20:00" },
    });
  });

  it("changes one date only, leaving the class and its later dates alone", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serve(schoolWorkspace({ offerings: { classes: [schoolClass()] } }));
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: /^Dates/ }));
    await user.click(screen.getByRole("button", { name: "Change Tue, Dec 15" }));
    const form = screen.getByRole("form", { name: "Change Tue, Dec 15" });
    fireEvent.change(within(form).getByLabelText("Start time"), { target: { value: "20:00" } });
    await user.click(within(form).getByRole("button", { name: "Save change" }));

    await waitFor(() => expect(calls("school_class_change_save")).toHaveLength(1));
    expect(calls("school_class_change_save")[0][1]).toMatchObject({ p_local_date: "2026-12-15", p_scope: "occurrence" });
    // The weekly base is never rewritten for a one-date change.
    expect(calls("school_offering_save")).toHaveLength(0);
  });

  it("cancels one date without touching the others, and lists it as cancelled with a restore", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serve(
      schoolWorkspace({
        offerings: {
          classes: [
            schoolClass({ changes: [{ local_date: "2026-12-15", scope: "occurrence", changes: { cancelled: true } }] }),
          ],
        },
      })
    );
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: /^Dates/ }));
    expect(screen.getByRole("button", { name: "Restore Tue, Dec 15" })).toBeInTheDocument();
    for (const day of ["Dec 8", "Dec 22", "Dec 29"]) {
      expect(screen.getByRole("button", { name: `Cancel Tue, ${day}` })).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: "Cancel Tue, Dec 22" }));
    const form = screen.getByRole("form", { name: "Cancel Tue, Dec 22" });
    await user.click(within(form).getByRole("button", { name: "Cancel class" }));

    await waitFor(() => expect(calls("school_class_change_save")).toHaveLength(1));
    expect(calls("school_class_change_save")[0][1]).toMatchObject({
      p_local_date: "2026-12-22",
      p_scope: "occurrence",
      p_changes: { cancelled: true },
    });
  });

  it("restoring a date cancelled on its own removes that change", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serve(
      schoolWorkspace({
        offerings: {
          classes: [
            schoolClass({ changes: [{ local_date: "2026-12-15", scope: "occurrence", changes: { cancelled: true } }] }),
          ],
        },
      })
    );
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: /^Dates/ }));
    await user.click(screen.getByRole("button", { name: "Restore Tue, Dec 15" }));
    await waitFor(() => expect(calls("school_class_change_clear")).toHaveLength(1));
    expect(calls("school_class_change_clear")[0][1]).toEqual({
      p_school_id: "school-1",
      p_series_id: "class-1",
      p_local_date: "2026-12-15",
      p_scope: "occurrence",
    });
  });

  it("shows the changed time on the boundary and later dates but not earlier ones", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serve(
      schoolWorkspace({
        offerings: {
          classes: [
            schoolClass({ changes: [{ local_date: "2026-12-15", scope: "future", changes: { start_time: "20:00" } }] }),
          ],
        },
      })
    );
    renderTimetable();

    await user.click(await screen.findByRole("button", { name: /^Dates/ }));
    const item = (key: string) => document.querySelector(`[data-occurrence-key="class-1:${key}"]`) as HTMLElement;
    expect(within(item("2026-12-08")).getByText("7:00 PM – 8:00 PM")).toBeInTheDocument();
    expect(within(item("2026-12-15")).getByText("8:00 PM – 9:00 PM")).toBeInTheDocument();
    expect(within(item("2026-12-22")).getByText("8:00 PM – 9:00 PM")).toBeInTheDocument();
  });
});
