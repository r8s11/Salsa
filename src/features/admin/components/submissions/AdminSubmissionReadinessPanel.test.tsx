import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AdminSubmissionReadinessPanel from "./AdminSubmissionReadinessPanel";
import { evaluateEventReadiness } from "../../../../shared/seo/eventReadiness.mjs";

const ID = "123e4567-e89b-42d3-a456-426614174000";

const submission = (over = {}) => ({
  id: ID,
  slug: "friday-social",
  title: "Friday Social",
  description:
    "A weekly salsa and bachata social with a beginner class at the start and a full floor all night.",
  event_type: "social",
  event_types: ["social"],
  event_date: "2026-12-19T01:00:00.000Z",
  city: "new-york-city",
  location: "The Copper Room",
  address: "288 Green St",
  host: "Copper Room Events",
  image_url: "https://images.example.com/a.jpg",
  price_type: "free",
  rsvp_link: "https://tickets.example.com/friday",
  taxonomy_terms: [{ name: "Salsa", category: "dance_style" }],
  ...over,
});

describe("AdminSubmissionReadinessPanel", () => {
  it("shows blocking issues separately from suggestions, with a code and a correction", () => {
    const readiness = evaluateEventReadiness(submission({ title: "", image_url: null }));
    render(<AdminSubmissionReadinessPanel readiness={readiness} />);

    expect(screen.getByRole("heading", { name: /Must be fixed before publishing \(1\)/ })).toBeInTheDocument();
    expect(screen.getByText("The event has no title.")).toBeInTheDocument();
    expect(screen.getByText("Add the name of the night.")).toBeInTheDocument();
    expect(screen.getByText("title_missing")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Suggestions/ })).toBeInTheDocument();
    expect(screen.getByText("There is no flyer.")).toBeInTheDocument();
  });

  it("says nothing blocks when only suggestions remain", () => {
    const readiness = evaluateEventReadiness(submission({ image_url: null, host: null }));
    render(<AdminSubmissionReadinessPanel readiness={readiness} />);

    expect(screen.getByText(/Nothing blocks publication\./)).toBeInTheDocument();
    expect(screen.queryByText(/Must be fixed/)).not.toBeInTheDocument();
  });

  it("shows a fully ready state", () => {
    const readiness = {
      ...evaluateEventReadiness(submission()),
      advisory: [],
      findings: [],
    };
    render(<AdminSubmissionReadinessPanel readiness={readiness} />);
    expect(
      screen.getByText("Nothing blocks publication and no improvements are outstanding.")
    ).toBeInTheDocument();
  });

  it("links a finding to the field it is fixed in", () => {
    const readiness = evaluateEventReadiness(submission({ title: "" }));
    render(
      <AdminSubmissionReadinessPanel
        readiness={readiness}
        fieldTargets={{ title: "#submission-overview-heading" }}
      />
    );
    expect(screen.getByRole("link", { name: "#submission-overview-heading" })).toHaveAttribute(
      "href",
      "#submission-overview-heading"
    );
  });

  it("has no action that could change the submission's status", () => {
    const readiness = evaluateEventReadiness(submission({ title: "" }));
    render(<AdminSubmissionReadinessPanel readiness={readiness} fieldTargets={{ title: "#x" }} />);
    for (const button of screen.queryAllByRole("button")) {
      expect(button).not.toHaveTextContent(/approve|reject|publish/i);
    }
    // The only interactive element is a link to a field, never a decision.
    const links = screen.queryAllByRole("link");
    expect(links.every((link) => link.getAttribute("href")?.startsWith("#"))).toBe(true);
  });

  it("distinguishes loading, error and no-data states", () => {
    const { rerender } = render(<AdminSubmissionReadinessPanel readiness={null} isLoading />);
    expect(screen.getByText(/Checking publishing readiness/)).toBeInTheDocument();

    rerender(<AdminSubmissionReadinessPanel readiness={null} error="Network down" />);
    expect(screen.getByText(/Readiness could not be checked: Network down/)).toBeInTheDocument();

    rerender(<AdminSubmissionReadinessPanel readiness={null} />);
    expect(screen.getByText(/No saved event data to check yet/)).toBeInTheDocument();
  });

  it("keeps the last list visible when a refresh fails, and says it is stale", () => {
    const readiness = evaluateEventReadiness(submission());
    render(<AdminSubmissionReadinessPanel readiness={readiness} error="Network down" />);
    expect(screen.getByText(/this list is from the last saved data/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Publishing readiness/ })).toBeInTheDocument();
  });

  it("reflects the latest saved data on every render", () => {
    const { rerender } = render(
      <AdminSubmissionReadinessPanel readiness={evaluateEventReadiness(submission({ title: "" }))} />
    );
    expect(screen.getByText("The event has no title.")).toBeInTheDocument();

    rerender(<AdminSubmissionReadinessPanel readiness={evaluateEventReadiness(submission())} />);
    expect(screen.queryByText("The event has no title.")).not.toBeInTheDocument();
  });
});
