import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { TicketQRCode } from "./TicketQRCode";

describe("TicketQRCode", () => {
  it("renders a supplied payload as a scannable SVG QR", () => {
    render(<TicketQRCode value="opaque-token-123" />);
    const svg = screen.getByRole("img", { name: "Ticket QR code" });
    expect(svg.tagName).toBe("svg");
    expect(svg.querySelector("path")?.getAttribute("d")).toBeTruthy();
  });

  it("encodes a different payload differently", () => {
    const { rerender } = render(<TicketQRCode value="A" />);
    const first = screen.getByRole("img").querySelector("path")?.getAttribute("d");
    rerender(<TicketQRCode value="A totally different payload" />);
    expect(screen.getByRole("img").querySelector("path")?.getAttribute("d")).not.toBe(first);
  });

  it("carries no attendee data of its own", () => {
    render(<TicketQRCode value="opaque-token-123" reference="T-9" />);
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/@|email|card|cvv/i);
    expect(screen.getByText("Reference: T-9")).toBeInTheDocument();
  });

  it("leaves a quiet zone around the modules", () => {
    render(<TicketQRCode value="X" />);
    const svg = screen.getByRole("img");
    const viewBox = svg.getAttribute("viewBox") ?? "";
    const [, , w] = viewBox.split(" ").map(Number);
    const modules = 21; // version 1
    expect(w).toBeGreaterThanOrEqual(modules + 8);
  });

  it("shows an expired state without a code", () => {
    render(<TicketQRCode value="X" state="expired" reference="T-9" />);
    expect(screen.getByRole("img", { name: "Ticket QR code" })).toHaveTextContent("QR code expired");
    expect(screen.getByText("Reference: T-9")).toBeInTheDocument();
    expect(document.querySelector("svg")).toBeNull();
  });

  it("shows an unavailable state for an empty payload", () => {
    render(<TicketQRCode value="" />);
    expect(screen.getByRole("img")).toHaveTextContent("QR code not shown");
  });
});
