import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import TrustLabels from "./TrustLabels";
import type { InstructorTrustLabels } from "@/features/entities/model/trustLabels";

const labels: InstructorTrustLabels = {
  slug: "ana-rivera",
  control: {
    state: "owned",
    label: "Profile managed by its owner",
    explanation: "An approved owner manages this listing. That shows control of the page, not teaching qualifications.",
  },
  affiliation: {
    state: "confirmed",
    count: 2,
    label: "Current school appointment",
    explanation: "A school and this instructor both confirmed a current teaching appointment. Founder, guest or former links do not count.",
  },
  credential: {
    state: "stated",
    label: "Training stated by the instructor",
    explanation: "The instructor listed this training or certification. Salsa Segura has not verified it.",
  },
};

it("shows three distinct labels with text and an icon each, never colour alone", () => {
  const { container } = render(<TrustLabels labels={labels} />);
  for (const label of [labels.control!, labels.affiliation!, labels.credential!]) {
    const badge = screen.getByText(label.label).closest("li");
    expect(badge).not.toBeNull();
    expect(badge!.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(badge!.textContent).toContain(label.label);
  }
  expect(container.querySelectorAll(".pf-trust__item")).toHaveLength(3);
  // Two confirmed schools is a count, not a second label.
  expect(screen.getByText("2")).toBeInTheDocument();
});

it("never calls a stated credential verified", () => {
  render(<TrustLabels labels={labels} />);
  // The explanation says it is *not* verified; the page never claims otherwise.
  expect(screen.queryByText("Verified")).toBeNull();
  expect(screen.getByText("Training stated by the instructor")).toBeInTheDocument();
});

it("explains each label's source on demand and names it in the trigger", () => {
  const { container } = render(<TrustLabels labels={labels} />);
  const help = container.querySelectorAll("summary")[1];
  // The visible words stay in the name; the hidden suffix only says which label.
  expect(help.textContent).toContain("What this means");
  expect(help.textContent).toContain("Current school appointment");
  expect(help.closest("details")).not.toHaveAttribute("open");
  fireEvent.click(help);
  expect(help.closest("details")).toHaveAttribute("open");
  expect(screen.getByText(labels.affiliation!.explanation)).toBeInTheDocument();
});

it("labels an owner with no appointment for control only", () => {
  const { container } = render(<TrustLabels labels={{ slug: "ana-rivera", control: labels.control, affiliation: null, credential: null }} />);
  expect(screen.getByText("Profile managed by its owner")).toBeInTheDocument();
  expect(screen.queryByText("Current school appointment")).toBeNull();
  expect(screen.queryByText("Training stated by the instructor")).toBeNull();
  expect(container.querySelectorAll(".pf-trust__item")).toHaveLength(1);
});

it("renders nothing when no source applies", () => {
  const { container } = render(<TrustLabels labels={{ slug: "ana-rivera", control: null, affiliation: null, credential: null }} />);
  expect(container).toBeEmptyDOMElement();
  expect(render(<TrustLabels labels={null} />).container).toBeEmptyDOMElement();
});
