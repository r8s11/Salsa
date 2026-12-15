import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationPage } from "./RegistrationPage";

const EVENT = { title: "Salsa Night", when: "Friday, December 20 at 9 PM", venue: "The Hall", city: "Brooklyn", organizer: "Salsa BK" };

describe("RegistrationPage", () => {
  it("presents the event and hosts the form", () => {
    render(<RegistrationPage event={EVENT} backHref="/events/1"><p>FORM</p></RegistrationPage>);
    expect(screen.getByRole("heading", { level: 1, name: "Salsa Night" })).toBeInTheDocument();
    expect(screen.getByText("The Hall, Brooklyn")).toBeInTheDocument();
    expect(screen.getByText("Hosted by Salsa BK")).toBeInTheDocument();
    expect(screen.getByText("FORM")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the event" })).toHaveAttribute("href", "/events/1");
  });

  it("shows a loading state", () => {
    render(<RegistrationPage loading backHref="/events/1" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading registration…");
  });

  it("shows an error with retry and a way back", () => {
    const onRetry = vi.fn();
    render(<RegistrationPage error="Registration is closed" onRetry={onRetry} backHref="/events/1" />);
    expect(screen.getByRole("heading", { level: 1, name: /Registration isn/ })).toBeInTheDocument();
    screen.getByRole("button", { name: "Try again" }).click();
    expect(onRetry).toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Back to the event" })).toBeInTheDocument();
  });

  it("hides the form when the supplied state says registration is closed", () => {
    const { rerender } = render(<RegistrationPage event={EVENT} availability="sold-out" backHref="/e/1"><p>FORM</p></RegistrationPage>);
    expect(screen.getByRole("heading", { level: 2, name: "This event is full" })).toBeInTheDocument();
    expect(screen.queryByText("FORM")).not.toBeInTheDocument();
    rerender(<RegistrationPage event={EVENT} availability="sales-ended" backHref="/e/1"><p>FORM</p></RegistrationPage>);
    expect(screen.getByRole("heading", { level: 2, name: "Registration is closed" })).toBeInTheDocument();
  });

  it("shows a flyer with an accessible name when supplied", () => {
    render(<RegistrationPage event={{ ...EVENT, imageUrl: "/flyer.png", imageAlt: "Salsa Night flyer" }} backHref="/e/1" />);
    expect(screen.getByRole("img", { name: "Salsa Night flyer" })).toHaveAttribute("src", "/flyer.png");
  });
});
