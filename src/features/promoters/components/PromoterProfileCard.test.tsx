import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterProfileCard } from "./PromoterProfileCard";

describe("PromoterProfileCard", () => {
  it("shows the supplied identity and relationship", () => {
    render(<PromoterProfileCard displayName="Ana Ruiz" avatarUrl="/ana.png" profileHref="/p/ana" relationshipStatus="Active" programName="Downtown" eventCount={3} />);
    expect(screen.getByRole("article", { name: "Ana Ruiz" })).toBeInTheDocument();
    expect(document.querySelector("img")).toHaveAttribute("src", "/ana.png");
    expect(screen.getByRole("link", { name: "Public profile" })).toHaveAttribute("href", "/p/ana");
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("3 assigned events")).toBeInTheDocument();
  });

  it("falls back to initials when the avatar is missing", () => {
    render(<PromoterProfileCard displayName="Ana Ruiz" />);
    expect(screen.getByText("AR")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  it("tolerates incomplete optional fields", () => {
    render(<PromoterProfileCard displayName="Beto" />);
    expect(screen.queryByText(/assigned/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("uses one event wording for a single event", () => {
    render(<PromoterProfileCard displayName="Beto" eventCount={1} />);
    expect(screen.getByText("1 assigned event")).toBeInTheDocument();
  });

  it("supports compact and expanded variants", () => {
    const { rerender } = render(<PromoterProfileCard displayName="Beto" programName="Downtown" eventCount={2} />);
    expect(screen.getByText("Downtown")).toBeInTheDocument();
    rerender(<PromoterProfileCard displayName="Beto" programName="Downtown" eventCount={2} variant="compact" />);
    expect(screen.queryByText("Downtown")).not.toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveAttribute("data-variant", "compact");
  });

  it("renders status and action slots", () => {
    const onViewProfile = vi.fn();
    const onAction = vi.fn();
    render(<PromoterProfileCard displayName="Ana" statusSlot={<span>Invited</span>} onViewProfile={onViewProfile} contextAction={{ label: "Resend invite", onAction }} />);
    expect(screen.getByText("Invited")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View promoter" }));
    fireEvent.click(screen.getByRole("button", { name: "Resend invite" }));
    expect(onViewProfile).toHaveBeenCalled();
    expect(onAction).toHaveBeenCalled();
  });

  it("keeps a long name whole", () => {
    const long = "María de los Ángeles Fernández y González del Valle";
    render(<PromoterProfileCard displayName={long} />);
    expect(screen.getByRole("heading", { name: long })).toHaveAttribute("title", long);
  });
});
