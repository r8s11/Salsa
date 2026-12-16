import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { CityLookupEntry } from "../../metros/model/cityLookup";
import EventForm, { CAPABILITIES } from "./EventForm";
import { draftToSubmission, type EventFormDraft } from "./EventForm/types";

vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({
    metros: [
      { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
      { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
    ],
    loading: false,
    error: null,
  }),
}));

const catalog: CityLookupEntry[] = [
  { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
  { slug: "new-york-city", name: "New York City", stateRegion: "NY", countryCode: "US" },
];
const ambiguousCatalog: CityLookupEntry[] = [
  { slug: "springfield-east", name: "Springfield", stateRegion: "IL", countryCode: "US" },
  { slug: "springfield-west", name: "Springfield", stateRegion: "IL", countryCode: "US" },
];

const initialDraft: EventFormDraft = {
  title: "Salsa Social",
  description: "",
  event_type: "social",
  city: "boston",
  sublocation: "",
  neighborhood: null,
  event_date: "2026-12-20",
  event_time: "20:00",
  recurrence: "",
  location: "Club",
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

function FormHarness({ addressCatalog }: { addressCatalog: ReadonlyArray<CityLookupEntry> }) {
  const [draft, setDraft] = useState(initialDraft);
  const payload = draftToSubmission(draft, null);
  return (
    <>
      <EventForm
        draft={draft}
        onChange={setDraft}
        capabilities={CAPABILITIES.submit}
        addressCatalog={addressCatalog}
      />
      <output data-testid="submission-payload">{JSON.stringify(payload)}</output>
    </>
  );
}

function payload() {
  return JSON.parse(screen.getByTestId("submission-payload").textContent ?? "{}");
}

describe("EventForm address autocomplete", () => {
  it("submits a selected metro and address, then preserves manual corrections", () => {
    render(<FormHarness addressCatalog={catalog} />);
    const address = screen.getByRole("combobox", { name: "Address" });

    fireEvent.change(address, { target: { value: "New York" } });
    fireEvent.keyDown(address, { key: "ArrowDown" });
    fireEvent.keyDown(address, { key: "Enter" });

    expect(screen.getByLabelText("City *")).toHaveValue("new-york-city");
    expect(address).toHaveValue("New York City, NY, US");
    expect(payload()).toMatchObject({ city: "new-york-city", address: "New York City, NY, US" });

    fireEvent.change(address, { target: { value: "Studio 42, Brooklyn, NY" } });
    expect(address).toHaveValue("Studio 42, Brooklyn, NY");
    expect(screen.getByLabelText("City *")).toHaveValue("new-york-city");
    expect(payload()).toMatchObject({ city: "new-york-city", address: "Studio 42, Brooklyn, NY" });
  });

  it("keeps the selected metro when a location has no unambiguous metro assignment", () => {
    render(<FormHarness addressCatalog={ambiguousCatalog} />);
    const address = screen.getByRole("combobox", { name: "Address" });

    fireEvent.change(address, { target: { value: "Springfield" } });
    fireEvent.click(screen.getByRole("option", { name: "Springfield, IL" }));

    expect(screen.getByLabelText("City *")).toHaveValue("boston");
    expect(address).toHaveValue("Springfield, IL, US");
    expect(payload()).toMatchObject({ city: "boston", address: "Springfield, IL, US" });
  });
});
