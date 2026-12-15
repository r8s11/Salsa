import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import EventForm, { CAPABILITIES } from "./EventForm";
import type { EventFormDraft } from "./EventForm";

vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({
    metros: [
      { slug: "boston", name: "Boston" },
      { slug: "new-york-city", name: "New York City" },
    ],
    loading: false,
    error: null,
  }),
}));

const draft: EventFormDraft = {
  title: "",
  description: "",
  event_type: "",
  city: "boston",
  sublocation: "",
  neighborhood: null,
  event_date: "",
  event_time: "",
  recurrence: "",
  location: "",
  address: "",
  venue_id: "",
  price_type: "",
  price_amount: "",
  dress_code: "",
  arrival_note: "",
  accessibility_note: "",
  age_limit: "",
  rsvp_link: "",
  image_url: "",
  image_urls: [],
  host: "",
  contact_email: "",
  contact_instagram: "",
  contact_website: "",
  submitter_name: "",
  submitter_email: "",
  dance_styles: [],
  taxonomy_term_ids: [],
};

function sectionNames() {
  return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
}

describe("EventForm", () => {
  it("keeps recurrence and external RSVP defaults while allowing the artist slot", () => {
    const { rerender } = render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.organizerCreate} />);
    expect(screen.getByLabelText("Repeats weekly")).toBeInTheDocument();
    expect(screen.getByLabelText("RSVP link")).toBeInTheDocument();
    rerender(<EventForm draft={draft} onChange={vi.fn()} capabilities={{ ...CAPABILITIES.organizerCreate, recurrence: false }} renderRsvpField={() => <label>Artist capture<input name="artist-capture" /></label>} />);
    expect(screen.queryByLabelText("Repeats weekly")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("RSVP link")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Artist capture")).toBeInTheDocument();
  });
  it("links every visible section in authoring order with accessible targets", () => {
    render(
      <EventForm
        draft={draft}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.organizerEdit}
        renderFlyerField={() => <p>Upload flyer</p>}
      />
    );

    const nav = screen.getByRole("navigation", { name: "Form sections" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Basics",
      "Styles & tags",
      "When",
      "Where",
      "Pricing & RSVP",
      "Practical details",
      "Artwork",
      "Host & contact",
    ]);
    for (const link of links) {
      const target = link.getAttribute("href")?.slice(1);
      expect(target).toBeTruthy();
      expect(document.getElementById(target!)).toBeInTheDocument();
    }
  });

  it("puts the artwork link first when artwork leads the form", () => {
    render(
      <EventForm
        draft={draft}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.admin}
        renderFlyerField={() => <p>Upload flyer</p>}
        flyerFirst
      />
    );

    const nav = screen.getByRole("navigation", { name: "Form sections" });
    expect(within(nav).getAllByRole("link")[0]).toHaveTextContent("Artwork");
  });

  it("renders submit sections in authoring order without admin fields", () => {
    render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.submit} />);
    expect(sectionNames()).toEqual([
      "Basics",
      "Styles & tags",
      "When",
      "Where",
      "Pricing & RSVP",
      "Practical details Optional",
      "Your info",
    ]);
    expect(screen.queryByRole("heading", { name: "Artwork" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Host & contact" })).not.toBeInTheDocument();
  });

  it("renders organizer artwork without submitter or admin fields", () => {
    render(
      <EventForm
        draft={draft}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.organizerEdit}
        renderFlyerField={() => <p>Upload flyer</p>}
      />
    );
    expect(sectionNames()).toEqual([
      "Basics",
      "Styles & tags",
      "When",
      "Where",
      "Pricing & RSVP",
      "Practical details Optional",
      "Artwork",
      "Host & contact",
    ]);
    expect(screen.getByText("Upload flyer")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Your info" })).not.toBeInTheDocument();
  });

  it("does not offer artwork entry without a caller-provided flyer uploader", () => {
    render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.organizerCreate} />);

    expect(screen.queryByRole("heading", { name: "Artwork" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Image URL")).not.toBeInTheDocument();
  });

  it("omits artwork for moderation submission edits without a canonical event id", () => {
    render(
      <EventForm
        draft={draft}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.organizerSubmissionEdit}
      />
    );

    expect(screen.queryByRole("heading", { name: "Artwork" })).not.toBeInTheDocument();
  });

  it("updates event type, city, and price", () => {
    const onChange = vi.fn();
    render(<EventForm draft={draft} onChange={onChange} capabilities={CAPABILITIES.submit} />);

    fireEvent.click(screen.getByRole("button", { name: "Class" }));
    fireEvent.change(screen.getByLabelText("City *"), { target: { value: "new-york-city" } });
    fireEvent.click(screen.getByRole("button", { name: "Paid" }));

    expect(onChange).toHaveBeenNthCalledWith(1, {
      ...draft,
      event_type: "class",
      event_types: ["class"],
    });
    expect(onChange).toHaveBeenNthCalledWith(2, {
      ...draft,
      city: "new-york-city",
      sublocation: "",
      neighborhood: null,
    });
    expect(onChange).toHaveBeenNthCalledWith(3, { ...draft, price_type: "paid" });
  });

  it("clears neighborhood when borough changes and clears borough and neighborhood when city changes", () => {
    const onChange = vi.fn();
    render(
      <EventForm
        draft={{ ...draft, city: "new-york-city", sublocation: "brooklyn", neighborhood: "williamsburg" }}
        onChange={onChange}
        capabilities={CAPABILITIES.submit}
      />
    );

    fireEvent.change(screen.getByLabelText("Borough"), { target: { value: "queens" } });
    expect(onChange).toHaveBeenCalledWith({
      ...draft,
      city: "new-york-city",
      sublocation: "queens",
      neighborhood: null,
    });
    onChange.mockClear();
    fireEvent.change(screen.getByLabelText("City *"), { target: { value: "boston" } });
    expect(onChange).toHaveBeenCalledWith({
      ...draft,
      city: "boston",
      sublocation: "",
      neighborhood: null,
    });
  });
  it("lists curated neighborhoods for the selected parent and preserves a loaded selection", () => {
    const onChange = vi.fn();
    const bostonDraft = { ...draft, city: "boston", neighborhood: "back-bay" };
    render(<EventForm draft={bostonDraft} onChange={onChange} capabilities={CAPABILITIES.submit} />);

    const neighborhood = screen.getByLabelText("Neighborhood") as HTMLSelectElement;
    expect(neighborhood.value).toBe("back-bay");
    expect(screen.getByRole("option", { name: "Back Bay" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Astoria" })).not.toBeInTheDocument();
    fireEvent.change(neighborhood, { target: { value: "allston" } });
    expect(onChange).toHaveBeenCalledWith({ ...bostonDraft, neighborhood: "allston" });
  });
  it("requires an NYC borough before neighborhood options are available", () => {
    const onChange = vi.fn();
    const props = { onChange, capabilities: CAPABILITIES.submit };
    const { rerender } = render(
      <EventForm draft={{ ...draft, city: "new-york-city" }} {...props} />
    );
    expect(screen.getByLabelText("Neighborhood")).toBeDisabled();
    expect(screen.queryByRole("option", { name: "Williamsburg" })).not.toBeInTheDocument();

    rerender(
      <EventForm
        draft={{ ...draft, city: "new-york-city", sublocation: "brooklyn" }}
        {...props}
      />
    );
    expect(screen.getByLabelText("Neighborhood")).toBeEnabled();
    expect(screen.getByRole("option", { name: "Williamsburg" })).toBeInTheDocument();
  });
  describe("event type multi-select", () => {
    const typeButton = (name: string) => screen.getByRole("button", { name });

    function Harness({ initial = draft }: { initial?: EventFormDraft }) {
      const [value, setValue] = useState(initial);
      return (
        <>
          <EventForm draft={value} onChange={setValue} capabilities={CAPABILITIES.submit} />
          <output data-testid="types">{JSON.stringify([value.event_type, value.event_types])}</output>
        </>
      );
    }
    const stored = () => JSON.parse(screen.getByTestId("types").textContent ?? "null");

    it("offers Concert beside the other types", () => {
      render(<Harness />);
      expect(typeButton("Concert")).toBeVisible();
    });

    it("exposes only canonical standardized event types on organizer creation", () => {
      render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.organizerCreate} />);
      const group = screen.getByRole("group", { name: "Event type *" });
      expect(within(group).getAllByRole("button").map((button) => button.textContent)).toEqual([
        "Social",
        "Class",
        "Workshop",
        "Live Music",
        "Concert",
      ]);
      expect(within(group).queryByRole("textbox")).not.toBeInTheDocument();
    });

    it("keeps two selected categories pressed and records the first as primary", () => {
      render(<Harness />);

      fireEvent.click(typeButton("Live Music"));
      fireEvent.click(typeButton("Concert"));

      expect(typeButton("Live Music")).toHaveAttribute("aria-pressed", "true");
      expect(typeButton("Concert")).toHaveAttribute("aria-pressed", "true");
      expect(typeButton("Social")).toHaveAttribute("aria-pressed", "false");
      expect(stored()).toEqual(["live_music", ["live_music", "concert"]]);
      expect(screen.getByText(/first one you pick sets the calendar color/)).toHaveTextContent(
        "calendar color: Live Music."
      );
    });

    it("promotes the next selection when the primary is removed", () => {
      render(<Harness />);
      fireEvent.click(typeButton("Social"));
      fireEvent.click(typeButton("Class"));
      fireEvent.click(typeButton("Workshop"));

      fireEvent.click(typeButton("Social"));

      expect(typeButton("Social")).toHaveAttribute("aria-pressed", "false");
      expect(stored()).toEqual(["class", ["class", "workshop"]]);
    });

    it("clears both fields together when the last type is removed", () => {
      render(<Harness initial={{ ...draft, event_type: "class", event_types: ["class"] }} />);

      fireEvent.click(typeButton("Class"));

      expect(stored()).toEqual(["", []]);
    });

    it("shows a draft that only carries the primary as selected", () => {
      render(<Harness initial={{ ...draft, event_type: "workshop" }} />);

      expect(typeButton("Workshop")).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(typeButton("Concert"));
      expect(stored()).toEqual(["workshop", ["workshop", "concert"]]);
    });
  });
  it("renders taxonomy, venue, flyer, and host extensions for admins", () => {
    render(
      <EventForm
        draft={draft}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.admin}
        renderVenueField={() => <p>Venue search</p>}
        renderFlyerField={() => <p>Flyer upload</p>}
        taxonomyTerms={{
          danceStyles: [
            {
              id: "salsa",
              category: "dance_style",
              name: "Salsa",
              slug: "salsa",
              status: "active",
            },
          ],
          attributes: [
            {
              id: "outdoor",
              category: "event_attribute",
              name: "Outdoor",
              slug: "outdoor",
              status: "active",
            },
          ],
          archived: [],
        }}
      />
    );
    expect(sectionNames()).toEqual([
      "Basics",
      "Styles & tags",
      "When",
      "Where",
      "Pricing & RSVP",
      "Practical details Optional",
      "Artwork",
      "Host & contact",
    ]);
    expect(screen.getByText("Venue search")).toBeVisible();
    expect(screen.getByText("Flyer upload")).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Salsa" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Outdoor" })).toBeInTheDocument();
  });

  it("hides level attributes when the chosen event type has no level", () => {
    const { rerender } = render(<EventForm draft={{ ...draft, event_type: "concert", event_types: ["concert"] }} onChange={vi.fn()} capabilities={CAPABILITIES.admin} taxonomyTerms={{
      danceStyles: [],
      attributes: [{ id: "beginner", category: "event_attribute", name: "Beginner-Friendly", slug: "beginner-friendly", status: "active" }],
      archived: [],
    }} />);
    expect(screen.queryByRole("checkbox", { name: "Beginner-Friendly" })).not.toBeInTheDocument();
    rerender(<EventForm draft={{ ...draft, event_type: "workshop", event_types: ["workshop"] }} onChange={vi.fn()} capabilities={CAPABILITIES.admin} taxonomyTerms={{
      danceStyles: [],
      attributes: [{ id: "beginner", category: "event_attribute", name: "Beginner-Friendly", slug: "beginner-friendly", status: "active" }],
      archived: [],
    }} />);
    expect(screen.getByRole("checkbox", { name: "Beginner-Friendly" })).toBeInTheDocument();
  });

  it("offers the taxonomy dance styles instead of the fixed fallback list", () => {
    render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.submit} taxonomyTerms={{
      danceStyles: [
        { id: "on1", category: "dance_style", name: "Salsa On1", slug: "salsa-on1", status: "active" },
        { id: "on2", category: "dance_style", name: "Salsa On2", slug: "salsa-on2", status: "active" },
      ],
      attributes: [],
      archived: [],
    }} />);
    expect(screen.getByRole("button", { name: "Salsa On1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salsa On2" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kizomba" })).not.toBeInTheDocument();
  });

  it("keeps entered values when moving between sections and marks a field error accessibly", () => {
    function Host() {
      const [current, setCurrent] = useState<EventFormDraft>({ ...draft, event_type: "workshop", event_types: ["workshop"] });
      return (
        <>
          <EventForm
            draft={current}
            onChange={(next) => setCurrent(next)}
            capabilities={CAPABILITIES.submit}
            errors={{ title: "Enter a title." }}
          />
          <output data-testid="snapshot">{JSON.stringify(current)}</output>
        </>
      );
    }
    render(<Host />);
    const title = screen.getByLabelText("Event Title *");
    fireEvent.change(title, { target: { value: "Friday social" } });
    // Jump to another section, then come back: the value survives.
    fireEvent.click(screen.getByRole("link", { name: "When" }));
    fireEvent.click(screen.getByRole("link", { name: "Basics" }));
    expect(screen.getByLabelText("Event Title *")).toHaveValue("Friday social");
    expect(screen.getByTestId("snapshot").textContent).toContain("Friday social");
    // The error is announced by association, not only by color.
    const titleField = screen.getByLabelText("Event Title *");
    expect(titleField).toHaveAttribute("aria-invalid", "true");
    expect(titleField.getAttribute("aria-describedby")).toContain("event-title-error");
    expect(screen.getByText("Enter a title.")).toBeInTheDocument();
  });

  it("renders admin artwork first when flyerFirst is enabled", () => {
    render(
      <EventForm
        draft={draft}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.admin}
        flyerFirst
        renderFlyerField={() => <p>Flyer upload</p>}
      />
    );
    expect(sectionNames()).toEqual([
      "Artwork",
      "Basics",
      "Styles & tags",
      "When",
      "Where",
      "Pricing & RSVP",
      "Practical details Optional",
      "Host & contact",
    ]);
  });
});

describe("EventForm borough", () => {
  const nyc: EventFormDraft = { ...draft, city: "new-york-city" };

  function Harness({ initial }: { initial: EventFormDraft }) {
    const [value, setValue] = useState(initial);
    return (
      <>
        <EventForm draft={value} onChange={setValue} capabilities={CAPABILITIES.submit} />
        <output data-testid="state">{JSON.stringify([value.city, value.sublocation])}</output>
      </>
    );
  }
  const state = () => JSON.parse(screen.getByTestId("state").textContent ?? "null");

  it("offers All NYC plus the five boroughs only for New York City", () => {
    const { rerender } = render(
      <EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.submit} />
    );
    expect(screen.queryByLabelText("Borough")).not.toBeInTheDocument();

    rerender(<EventForm draft={nyc} onChange={vi.fn()} capabilities={CAPABILITIES.submit} />);
    const select = screen.getByLabelText("Borough");
    expect(select).toHaveValue("");
    expect(Array.from(select.querySelectorAll("option")).map((option) => option.textContent)).toEqual([
      "All NYC",
      "Manhattan",
      "Brooklyn",
      "Queens",
      "The Bronx",
      "Staten Island",
    ]);
  });

  it("writes the chosen borough slug onto the draft, and All NYC clears it", () => {
    const onChange = vi.fn();
    render(<EventForm draft={nyc} onChange={onChange} capabilities={CAPABILITIES.submit} />);

    fireEvent.change(screen.getByLabelText("Borough"), { target: { value: "staten-island" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...nyc, sublocation: "staten-island" });

    fireEvent.change(screen.getByLabelText("Borough"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...nyc, sublocation: "" });
  });

  it("clears the borough whenever the city changes, so it cannot come back stale", () => {
    render(<Harness initial={{ ...nyc, sublocation: "queens" }} />);
    expect(state()).toEqual(["new-york-city", "queens"]);

    fireEvent.change(screen.getByLabelText("City *"), { target: { value: "boston" } });
    expect(state()).toEqual(["boston", ""]);
    expect(screen.queryByLabelText("Borough")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("City *"), { target: { value: "new-york-city" } });
    expect(state()).toEqual(["new-york-city", ""]);
    expect(screen.getByLabelText("Borough")).toHaveValue("");
  });

  it("shows the borough error beside the field", () => {
    render(
      <EventForm
        draft={nyc}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.submit}
        errors={{ sublocation: "Choose a borough from the list, or leave it as All NYC." }}
      />
    );
    expect(screen.getByLabelText("Borough")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Choose a borough from the list, or leave it as All NYC.")).toBeVisible();
  });
});

describe("EventForm time zone control", () => {
  it("is not shown on public or organizer surfaces", () => {
    render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.submit} />);
    expect(screen.queryByLabelText("Time zone")).not.toBeInTheDocument();
  });

  it("shows the resolved zone as plain guidance when the surface cannot pick one", () => {
    render(
      <EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.organizerCreate} />
    );
    expect(screen.getByText("Event times are in America/New_York.")).toBeVisible();
    expect(screen.getByLabelText("Date *")).toHaveAccessibleDescription(
      "Event times are in America/New_York."
    );
    expect(screen.getByLabelText("Start Time")).toHaveAccessibleDescription(
      "Event times are in America/New_York."
    );
  });

  it("explains a missing zone when the selected city has none", () => {
    render(
      <EventForm
        draft={{ ...draft, city: "atlantis" }}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.organizerCreate}
      />
    );
    expect(screen.getByText(/no time zone/i)).toBeVisible();
  });

  it("shows the resolved zone and where it came from on the admin surface", () => {
    render(<EventForm draft={draft} onChange={vi.fn()} capabilities={CAPABILITIES.admin} />);
    expect(screen.getByLabelText("Time zone")).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Automatic (America/New_York, from metro)" })
    ).toBeInTheDocument();
  });

  it("reflects a venue zone that overrides the city", () => {
    render(
      <EventForm
        draft={{ ...draft, venue_time_zone: "America/Chicago" }}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.admin}
      />
    );
    expect(
      screen.getByRole("option", { name: "Automatic (America/Chicago, from venue)" })
    ).toBeInTheDocument();
  });

  it("asks for a manual choice and explains why when nothing resolves", () => {
    render(
      <EventForm draft={{ ...draft, city: "atlantis" }} onChange={vi.fn()} capabilities={CAPABILITIES.admin} />
    );
    expect(screen.getByRole("option", { name: "Choose a time zone" })).toBeInTheDocument();
    expect(screen.getByText(/no time zone/i)).toBeInTheDocument();
  });

  it("reports an invalid zone by name instead of falling back", () => {
    render(
      <EventForm
        draft={{ ...draft, time_zone: "Mars/Olympus" }}
        onChange={vi.fn()}
        capabilities={CAPABILITIES.admin}
      />
    );
    expect(screen.getByText(/Mars\/Olympus/)).toBeInTheDocument();
  });

  it("writes an explicit choice onto the draft, and clears it back to automatic", () => {
    const onChange = vi.fn();
    render(<EventForm draft={draft} onChange={onChange} capabilities={CAPABILITIES.admin} />);
    fireEvent.change(screen.getByLabelText("Time zone"), { target: { value: "America/Los_Angeles" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...draft, time_zone: "America/Los_Angeles" });
    fireEvent.change(screen.getByLabelText("Time zone"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...draft, time_zone: undefined });
  });
});
