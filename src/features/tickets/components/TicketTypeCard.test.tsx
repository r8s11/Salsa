import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketTypeCard } from "./TicketTypeCard";

describe("TicketTypeCard", () => {
  it("shows name, price, description, badge and sales window", () => {
    render(
      <TicketTypeCard
        name="VIP"
        price={25}
        currency="EUR"
        description="Front row"
        availability="limited"
        salesWindowText="On sale until Dec 20"
      />
    );
    expect(screen.getByRole("heading", { name: "VIP" })).toBeInTheDocument();
    expect(screen.getByText("EUR 25.00")).toBeInTheDocument();
    expect(screen.getByText("Front row")).toBeInTheDocument();
    expect(screen.getByText("Limited availability")).toBeInTheDocument();
    expect(screen.getByText("On sale until Dec 20")).toBeInTheDocument();
  });

  it("keeps organizer inventory out of the public variant", () => {
    const { rerender } = render(<TicketTypeCard name="GA" price={10} sold={5} total={50} />);
    expect(screen.queryByRole("group", { name: "GA inventory" })).not.toBeInTheDocument();
    rerender(<TicketTypeCard name="GA" price={10} sold={5} total={50} variant="organizer" />);
    expect(screen.getByRole("group", { name: "GA inventory" })).toBeInTheDocument();
  });

  it("separates action slots from the selection control", () => {
    const onSelect = vi.fn();
    const onEdit = vi.fn();
    render(
      <TicketTypeCard name="GA" price={10} onSelect={onSelect} variant="organizer" actions={[{ label: "Edit", onAction: onEdit }]} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "GA actions" })).toBeInTheDocument();
  });

  it("blocks selection when sold out", () => {
    render(<TicketTypeCard name="GA" price={10} availability="sold-out" onSelect={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Select" })).toBeDisabled();
  });

  it("handles a long name, no description and an unset price", () => {
    const long = "General admission with a very long descriptive name that should wrap";
    render(<TicketTypeCard name={long} price={null} />);
    expect(screen.getByRole("heading", { name: long })).toHaveAttribute("title", long);
    expect(screen.getByText("Price not set")).toBeInTheDocument();
  });

  it("marks the selected card", () => {
    render(<TicketTypeCard name="GA" price={0} selected onSelect={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Selected" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Free")).toBeInTheDocument();
  });
});
