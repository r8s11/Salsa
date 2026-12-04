import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import FirstNight from "./FirstNight";

const renderBlock = () =>
  render(
    <MemoryRouter>
      <FirstNight />
    </MemoryRouter>
  );

describe("FirstNight", () => {
  it("leads to the calendar and the checklist without an account", () => {
    renderBlock();

    expect(screen.getByRole("heading", { name: "New to salsa or bachata?" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Find a class or workshop/ })).toHaveAttribute("href", "/calendar");
    expect(screen.getByRole("link", { name: /Your first night/ })).toHaveAttribute(
      "href",
      "/help/dancers#your-first-night"
    );
  });

  it("makes no beginner-friendly claim about events", () => {
    renderBlock();

    expect(document.body.textContent).not.toMatch(/beginner[- ]friendly/i);
  });
});