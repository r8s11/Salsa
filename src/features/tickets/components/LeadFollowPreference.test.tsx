import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { LeadFollowPreference } from "./LeadFollowPreference";

const DANCE_PREFERENCE_OPTIONS = ["Lead", "Follow", "Either", "No preference"] as const;

describe("LeadFollowPreference", () => {
  it("renders nothing when the event does not request it", () => {
    const { container } = render(<LeadFollowPreference value={null} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("offers only the supplied options", () => {
    render(<LeadFollowPreference value={null} onChange={vi.fn()} options={["Lead", "Follow"]} />);
    expect(screen.getByLabelText("Lead")).toBeInTheDocument();
    expect(screen.getByLabelText("Follow")).toBeInTheDocument();
    expect(screen.queryByLabelText("Either")).not.toBeInTheDocument();
  });

  it("reports the chosen preference and can clear it", () => {
    const onChange = vi.fn();
    const { rerender } = render(<LeadFollowPreference value={null} onChange={onChange} options={DANCE_PREFERENCE_OPTIONS} />);
    fireEvent.click(screen.getByLabelText("Either"));
    expect(onChange).toHaveBeenCalledWith("Either");
    rerender(<LeadFollowPreference value="Either" onChange={onChange} options={DANCE_PREFERENCE_OPTIONS} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("is neutral, optional and explains its purpose", () => {
    render(<LeadFollowPreference value={null} onChange={vi.fn()} options={DANCE_PREFERENCE_OPTIONS} />);
    expect(screen.getByText(/optional/i, { selector: "legend" })).toBeInTheDocument();
    expect(screen.getByText(/helps organizers plan workshops/i)).toBeInTheDocument();
    expect(screen.queryByText(/gentleman|ladies|man|woman/i)).not.toBeInTheDocument();
  });

  it("communicates disabled and error states", () => {
    render(<LeadFollowPreference value="Lead" onChange={vi.fn()} options={["Lead"]} disabled error="Pick a valid option" />);
    expect(screen.getByLabelText("Lead")).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a valid option");
  });
});
