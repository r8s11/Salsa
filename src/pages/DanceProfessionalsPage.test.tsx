import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DanceProfessionalsPage from "./DanceProfessionalsPage";

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/dance-professionals"]}>
      <DanceProfessionalsPage />
    </MemoryRouter>
  );

describe("DanceProfessionalsPage", () => {
  it("routes each audience to the access path that exists for it", () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "For dance professionals" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Artist or instructor/ })).toHaveAttribute("href", "/artists");
    expect(screen.getByRole("link", { name: /^School/ })).toHaveAttribute("href", "/schools");
    expect(screen.getByRole("link", { name: /^Venue/ })).toHaveAttribute("href", "/venues");
    expect(screen.getByRole("link", { name: /^DJ/ })).toHaveAttribute("href", "/djs");
    expect(screen.getByRole("link", { name: /^Organizer/ })).toHaveAttribute(
      "href",
      "/help/organizers#get-organizer-access"
    );
  });

  it("sends a missing listing to the request form with the workspace kind", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "Request a school" })).toHaveAttribute(
      "href",
      "/request-listing?kind=school"
    );
    expect(screen.getByRole("link", { name: "Request an artist" })).toHaveAttribute(
      "href",
      "/request-listing?kind=instructor"
    );
  });

  it("starts a listing with one clear action and states the review step", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "Submit an event" })).toHaveAttribute("href", "/submit");
    expect(screen.getByText(/reviews every submission before it is public/i)).toBeInTheDocument();
    expect(screen.queryByText(/thousand|visitors|reach|attendance/i)).not.toBeInTheDocument();
  });

  it("does not offer the Founders invitation as general eligibility", () => {
    renderPage();

    expect(screen.queryByRole("link", { name: /founder/i })).not.toBeInTheDocument();
  });
});